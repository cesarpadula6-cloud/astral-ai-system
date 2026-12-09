use std::env;
use std::fs;
use std::io::{self, Write};
use std::path::PathBuf;
use std::process::{Command, Stdio};

const REPO: &str = "cesarpadula6-cloud/astral-ai-system";
const LATEST_API: &str =
    "https://api.github.com/repos/cesarpadula6-cloud/astral-ai-system/releases/latest";

fn pause_before_exit() {
    print!("\nPressione ENTER para sair...");
    let _ = io::stdout().flush();
    let mut buf = String::new();
    let _ = io::stdin().read_line(&mut buf);
}

fn fetch_text(url: &str) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    let output = Command::new("curl.exe")
        .args([
            "-fsSL",
            "-H",
            "User-Agent: Astral-AI-Installer",
            "-H",
            "Accept: application/vnd.github+json",
            url,
        ])
        .output()
        .map_err(|e| format!("Falha ao executar curl.exe: {e}"))?;

    #[cfg(not(target_os = "windows"))]
    let output = Command::new("curl")
        .args([
            "-fsSL",
            "-H",
            "User-Agent: Astral-AI-Installer",
            "-H",
            "Accept: application/vnd.github+json",
            url,
        ])
        .output()
        .map_err(|e| format!("Falha ao executar curl: {e}"))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("Erro ao consultar {url}: {stderr}"));
    }

    String::from_utf8(output.stdout).map_err(|e| format!("Resposta UTF-8 inválida: {e}"))
}

fn download_file(url: &str, dest: &PathBuf) -> Result<(), String> {
    println!("Baixando: {url}");
    let dest_str = dest.to_string_lossy().to_string();

    #[cfg(target_os = "windows")]
    let status = Command::new("curl.exe")
        .args(["-fL", "--progress-bar", "-o", &dest_str, url])
        .stdin(Stdio::null())
        .status()
        .map_err(|e| format!("Falha ao baixar arquivo com curl.exe: {e}"))?;

    #[cfg(not(target_os = "windows"))]
    let status = Command::new("curl")
        .args(["-fL", "--progress-bar", "-o", &dest_str, url])
        .stdin(Stdio::null())
        .status()
        .map_err(|e| format!("Falha ao baixar arquivo com curl: {e}"))?;

    if !status.success() {
        return Err(format!("Download falhou com código: {status}"));
    }
    Ok(())
}

/// Extracts all `"browser_download_url": "..."` values from GitHub Releases JSON without external crates.
fn extract_download_urls(json: &str) -> Vec<String> {
    let key = "\"browser_download_url\"";
    let mut urls = Vec::new();
    let mut rest = json;

    while let Some(idx) = rest.find(key) {
        rest = &rest[idx + key.len()..];
        if let Some(colon) = rest.find(':') {
            rest = rest[colon + 1..].trim_start();
            if let Some(after_open) = rest.strip_prefix('"') {
                if let Some(end_quote) = after_open.find('"') {
                    urls.push(after_open[..end_quote].to_string());
                    rest = &after_open[end_quote + 1..];
                }
            }
        }
    }
    urls
}

fn extract_tag_name(json: &str) -> Option<String> {
    let key = "\"tag_name\"";
    let idx = json.find(key)?;
    let rest = &json[idx + key.len()..];
    let colon = rest.find(':')?;
    let after_open = rest[colon + 1..].trim_start().strip_prefix('"')?;
    let end_quote = after_open.find('"')?;
    Some(after_open[..end_quote].to_string())
}

#[cfg(target_os = "windows")]
fn install_platform(urls: &[String]) -> Result<(), String> {
    let url = urls
        .iter()
        .find(|u| u.ends_with("-setup.exe"))
        .or_else(|| urls.iter().find(|u| u.ends_with(".exe")))
        .or_else(|| urls.iter().find(|u| u.ends_with(".msi")))
        .ok_or("Nenhum instalador Windows (.exe ou .msi) encontrado na release.")?;

    let filename = url.rsplit('/').next().unwrap_or("astral-ai-setup.exe");
    let dest = env::temp_dir().join(filename);
    download_file(url, &dest)?;

    println!("\nIniciando o instalador do Windows: {}", dest.display());
    let status = if filename.ends_with(".msi") {
        Command::new("msiexec")
            .args(["/i", &dest.to_string_lossy()])
            .status()
    } else {
        Command::new(&dest).status()
    }
    .map_err(|e| format!("Não foi possível executar o instalador: {e}"))?;

    if !status.success() {
        return Err(format!("Instalador encerrado com código: {status}"));
    }

    println!("\nAstral AI System instalado com sucesso!");
    Ok(())
}

#[cfg(target_os = "linux")]
fn install_platform(urls: &[String]) -> Result<(), String> {
    let url = urls
        .iter()
        .find(|u| u.ends_with(".AppImage"))
        .ok_or("Nenhum pacote Linux (.AppImage) encontrado na release.")?;

    let home = env::var("HOME").map_err(|_| "Variável HOME não definida.")?;
    let bin_dir = PathBuf::from(&home).join(".local/bin");
    let apps_dir = PathBuf::from(&home).join(".local/share/applications");

    fs::create_dir_all(&bin_dir).map_err(|e| format!("Erro ao criar ~/.local/bin: {e}"))?;
    fs::create_dir_all(&apps_dir)
        .map_err(|e| format!("Erro ao criar ~/.local/share/applications: {e}"))?;

    let app_path = bin_dir.join("Astral-AI-System.AppImage");
    download_file(url, &app_path)?;

    let chmod = Command::new("chmod")
        .args(["+x", &app_path.to_string_lossy()])
        .status()
        .map_err(|e| format!("Erro ao executar chmod +x: {e}"))?;
    if !chmod.success() {
        return Err("Falha ao definir permissão de execução no AppImage.".into());
    }

    let desktop_entry = format!(
        "[Desktop Entry]\n\
         Type=Application\n\
         Name=Astral AI System\n\
         Comment=Open-source 7-agent sequential AI orchestrator\n\
         Exec={}\n\
         Terminal=false\n\
         Categories=Development;Utility;\n",
        app_path.display()
    );
    let desktop_path = apps_dir.join("astral-ai-system.desktop");
    fs::write(&desktop_path, desktop_entry)
        .map_err(|e| format!("Erro ao criar atalho .desktop: {e}"))?;

    println!("\nAstral AI System instalado com sucesso!");
    println!("  Binário: {}", app_path.display());
    println!("  Atalho:  {}", desktop_path.display());
    println!("\nAbrindo Astral AI System...");
    let _ = Command::new(&app_path)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn();
    Ok(())
}

#[cfg(target_os = "macos")]
fn install_platform(urls: &[String]) -> Result<(), String> {
    let prefer_suffix = if cfg!(target_arch = "aarch64") {
        "_aarch64.dmg"
    } else {
        "_x64.dmg"
    };

    let url = urls
        .iter()
        .find(|u| u.ends_with(prefer_suffix))
        .or_else(|| urls.iter().find(|u| u.ends_with(".dmg")))
        .ok_or("Nenhum instalador macOS (.dmg) encontrado na release.")?;

    let dmg_path = env::temp_dir().join("Astral-AI-System.dmg");
    download_file(url, &dmg_path)?;

    let mount_point = env::temp_dir().join("astral-ai-dmg-mount");
    let _ = fs::create_dir_all(&mount_point);

    println!("\nMontando imagem .dmg...");
    let attach = Command::new("hdiutil")
        .args([
            "attach",
            &dmg_path.to_string_lossy(),
            "-mountpoint",
            &mount_point.to_string_lossy(),
            "-nobrowse",
            "-quiet",
        ])
        .status()
        .map_err(|e| format!("Falha ao executar hdiutil attach: {e}"))?;

    if !attach.success() {
        return Err("Não foi possível montar o arquivo .dmg.".into());
    }

    let app_src = mount_point.join("Astral AI System.app");
    let target_dir = PathBuf::from("/Applications");
    let fallback_dir = PathBuf::from(env::var("HOME").unwrap_or_default()).join("Applications");

    let dest_base = if fs::metadata(&target_dir).is_ok() {
        target_dir
    } else {
        let _ = fs::create_dir_all(&fallback_dir);
        fallback_dir
    };
    let app_dest = dest_base.join("Astral AI System.app");

    println!("Copiando para {}...", app_dest.display());
    let _ = fs::remove_dir_all(&app_dest);
    let copy_status = Command::new("cp")
        .args([
            "-R",
            &app_src.to_string_lossy(),
            &app_dest.to_string_lossy(),
        ])
        .status()
        .map_err(|e| format!("Erro ao copiar .app: {e}"))?;

    let _ = Command::new("hdiutil")
        .args(["detach", &mount_point.to_string_lossy(), "-quiet"])
        .status();
    let _ = fs::remove_file(&dmg_path);

    if !copy_status.success() {
        return Err("Falha ao copiar Astral AI System.app para Applications.".into());
    }

    println!("\nAstral AI System instalado com sucesso em {}!", app_dest.display());
    let _ = Command::new("open").arg(&app_dest).spawn();
    Ok(())
}

fn run() -> Result<(), String> {
    println!("==========================================");
    println!("   ASTRAL AI SYSTEM — INSTALADOR OFICIAL");
    println!("==========================================");
    println!("Repositório: https://github.com/{REPO}");
    println!("Sistema:     {} ({})", env::consts::OS, env::consts::ARCH);
    println!();
    println!("Consultando última versão disponível...");

    let release_json = fetch_text(LATEST_API)?;
    let version = extract_tag_name(&release_json).unwrap_or_else(|| "latest".into());
    println!("Versão encontrada: {version}\n");

    let urls = extract_download_urls(&release_json);
    if urls.is_empty() {
        return Err("Nenhum binário encontrado na última release.".into());
    }

    install_platform(&urls)
}

fn main() {
    if let Err(err) = run() {
        eprintln!("\n[ERRO] {err}");
        pause_before_exit();
        std::process::exit(1);
    }
    pause_before_exit();
}
