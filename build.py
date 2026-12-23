"""Builds dist/Siraj.html (the whole game in one file) and, on Windows, dist/Siraj.exe.

Needs only Python 3 and the C# compiler that ships with the .NET Framework in Windows.
"""
import os
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DIST = ROOT / "dist"
CSC = Path(os.environ.get("WINDIR", r"C:\Windows")) / "Microsoft.NET/Framework64/v4.0.30319/csc.exe"


def swap(text, old, new):
    assert text.count(old) == 1, f"expected exactly one: {old}"
    return text.replace(old, new)


def main():
    DIST.mkdir(exist_ok=True)
    page = (ROOT / "index.html").read_text(encoding="utf8")
    for name in ("core", "gfx", "audio", "game"):
        code = (ROOT / f"{name}.js").read_text(encoding="utf8")
        assert "</script" not in code.lower() and "<!--" not in code
        page = swap(page, f'<script src="{name}.js"></script>', f"<script>\n{code}\n</script>")
    # Do not hold up the start of the game while the online fonts load
    page = swap(page, '<link rel="stylesheet" href="https://fonts',
                '<link rel="stylesheet" media="print" onload="this.media=\'all\'" href="https://fonts')
    (DIST / "Siraj.html").write_text(page, encoding="utf8")
    print("built dist/Siraj.html")

    if not CSC.exists():
        print("C# compiler not found, skipped Siraj.exe")
        return
    full = '<button class="btn" data-a="full">Full screen</button>'
    quit_ = '<button class="btn" id="quitGame" onclick="window.close()">Quit game</button>'
    (DIST / "game.html").write_text(swap(page, full, f'<div class="pair">{full}{quit_}</div>'), encoding="utf8")
    subprocess.check_call([
        str(CSC), "/nologo", "/target:winexe", "/platform:anycpu", "/optimize",
        r"/win32icon:..\windows\siraj.ico", "/resource:game.html,game.html",
        "/reference:System.Windows.Forms.dll", "/out:Siraj.exe", r"..\windows\Siraj.cs"], cwd=DIST)
    (DIST / "game.html").unlink()
    print("built dist/Siraj.exe")


if __name__ == "__main__":
    main()
