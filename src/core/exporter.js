/**
 * Zero-dependency project exporter.
 * Extracts Work, Code, Design, and Judge artifacts and bundles them into
 * a valid standard .zip archive (Store method + IEEE 802.3 CRC-32).
 */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Builds a valid ZIP binary (Uint8Array) from an array of { path, content } entries.
 */
export function buildZipBytes(entries) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.path.replace(/^\/+/, ''));
    const dataBytes =
      entry.content instanceof Uint8Array
        ? entry.content
        : encoder.encode(String(entry.content ?? ''));
    const checksum = crc32(dataBytes);
    const size = dataBytes.length;

    // Local file header (30 bytes + filename)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true); // Local file header signature
    lv.setUint16(4, 20, true); // Version needed to extract
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // Compression method: 0 (Store)
    lv.setUint16(10, 0, true); // Mod time
    lv.setUint16(12, 0, true); // Mod date
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true); // Extra field length
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    // Central directory header (46 bytes + filename)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true); // Central file header signature
    cv.setUint16(4, 20, true); // Version made by
    cv.setUint16(6, 20, true); // Version needed
    cv.setUint16(8, 0x0800, true); // UTF-8 flag
    cv.setUint16(10, 0, true); // Compression method: 0 (Store)
    cv.setUint16(12, 0, true); // Mod time
    cv.setUint16(14, 0, true); // Mod date
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true); // Extra length
    cv.setUint16(32, 0, true); // Comment length
    cv.setUint16(34, 0, true); // Disk number
    cv.setUint16(36, 0, true); // Internal attrs
    cv.setUint32(38, 0, true); // External attrs
    cv.setUint32(42, offset, true); // Relative offset of local header
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((acc, part) => acc + part.length, 0);

  // End of central directory record (22 bytes)
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalSize = offset + centralSize + eocd.length;
  const output = new Uint8Array(totalSize);
  let cursor = 0;
  for (const part of [...localParts, ...centralParts, eocd]) {
    output.set(part, cursor);
    cursor += part.length;
  }
  return output;
}

/**
 * Extracts fenced code blocks that specify a filename (e.g. ```js // filename: app.js).
 */
export function extractLabeledCodeBlocks(markdown, folderPrefix) {
  const text = String(markdown || '');
  const regex = /```([a-zA-Z0-9_-]*)(?:[^\n]*?(?:filename:\s*([^\s\n]+)))?[^\n]*\n([\s\S]*?)```/g;
  const extracted = [];
  let match;
  let counter = 1;

  while ((match = regex.exec(text)) !== null) {
    const lang = (match[1] || 'txt').toLowerCase();
    const explicitName = match[2]?.replace(/[^a-zA-Z0-9._/-]/g, '');
    const code = match[3].trim();
    if (!code) continue;

    const extMap = {
      javascript: 'js',
      js: 'js',
      typescript: 'ts',
      ts: 'ts',
      html: 'html',
      css: 'css',
      python: 'py',
      py: 'py',
      json: 'json',
      markdown: 'md',
      md: 'md',
    };
    const ext = extMap[lang] || lang || 'txt';
    const filename = explicitName || `snippet-${counter}.${ext}`;
    counter += 1;
    extracted.push({
      path: `${folderPrefix}/${filename}`,
      content: code + '\n',
    });
  }

  return extracted;
}

/**
 * Prepares the full set of exportable project files from a pipeline result.
 */
export function buildProjectFiles(result) {
  const outputs = result?.outputs || {};
  const entries = [
    {
      path: 'work/documentacao.md',
      content: outputs.work || '# Work\n\nSem conteúdo gerado.\n',
    },
    {
      path: 'code/codigo-completo.md',
      content: outputs.code || '# Code\n\nSem conteúdo gerado.\n',
    },
    {
      path: 'design/direcao-visual.md',
      content: outputs.design || '# Design\n\nSem conteúdo gerado.\n',
    },
    {
      path: 'relatorio/geral-e-master.md',
      content: [
        '# Prompt Original',
        result?.rawPrompt || '',
        '',
        '# Agente Geral',
        outputs.geral || '',
        '',
        '# Agente Master',
        outputs.master || '',
        '',
        '# Agente Learning',
        outputs.learning || '',
      ].join('\n'),
    },
    {
      path: 'relatorio/veredito-juiz.md',
      content: [
        '# Veredito do Agente Juiz',
        '',
        `- **Status:** ${result?.verdict?.status || 'N/A'}`,
        `- **Pontuação:** ${result?.verdict?.score ?? 'N/A'}/100`,
        `- **Retries utilizados:** ${result?.retriesUsed ?? 0} / ${result?.maxRetries ?? 3}`,
        '',
        '## Saída Completa do Juiz',
        outputs.juiz || '',
      ].join('\n'),
    },
  ];

  // Also extract individual labeled code/design files if present
  const seen = new Set(entries.map((e) => e.path));
  for (const file of [
    ...extractLabeledCodeBlocks(outputs.code, 'code'),
    ...extractLabeledCodeBlocks(outputs.design, 'design'),
  ]) {
    if (!seen.has(file.path)) {
      seen.add(file.path);
      entries.push(file);
    }
  }

  return entries;
}

export function createProjectZipBlob(result) {
  const files = buildProjectFiles(result);
  const bytes = buildZipBytes(files);
  return new Blob([bytes], { type: 'application/zip' });
}
