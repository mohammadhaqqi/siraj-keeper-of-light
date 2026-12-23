using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Text;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Siraj: Keeper of Light")]
[assembly: AssemblyProduct("Siraj: Keeper of Light")]
[assembly: AssemblyVersion("1.0.0.0")]

// Unpacks the embedded game and opens it full screen in its own Edge or Chrome window.
static class Program {
  static string Find(string exe, string rel) {
    foreach (var root in new[] { Registry.CurrentUser, Registry.LocalMachine })
      using (var k = root.OpenSubKey(@"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\" + exe)) {
        var v = k == null ? null : k.GetValue(null) as string;
        if (v != null && File.Exists(v.Trim('"'))) return v.Trim('"');
      }
    foreach (var n in new[] { "ProgramFiles(x86)", "ProgramW6432", "ProgramFiles", "LOCALAPPDATA" }) {
      var d = Environment.GetEnvironmentVariable(n);
      if (d != null && File.Exists(Path.Combine(d, rel))) return Path.Combine(d, rel);
    }
    return null;
  }
  [STAThread]
  static int Main(string[] args) {
    try {
      var dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "SirajGame");
      Directory.CreateDirectory(dir);
      var page = Path.Combine(dir, "Siraj.html");
      using (var s = Assembly.GetExecutingAssembly().GetManifestResourceStream("game.html"))
      using (var f = File.Create(page)) s.CopyTo(f);
      var app = Find("msedge.exe", @"Microsoft\Edge\Application\msedge.exe") ?? Find("chrome.exe", @"Google\Chrome\Application\chrome.exe");
      if (app == null) { MessageBox.Show("Siraj needs Microsoft Edge or Google Chrome to run.", "Siraj"); return 1; }
      var a = new StringBuilder();
      a.Append("--app=\"" + new Uri(page).AbsoluteUri + "\" --user-data-dir=\"" + Path.Combine(dir, "Profile") + "\"");
      a.Append(" --start-fullscreen --no-first-run --no-default-browser-check --disable-background-mode --disable-extensions --disable-sync --disable-features=Translate --autoplay-policy=no-user-gesture-required");
      foreach (var x in args) a.Append(" \"" + x.Replace("\"", "") + "\"");
      Process.Start(new ProcessStartInfo(app, a.ToString()) { UseShellExecute = false });
      return 0;
    } catch (Exception e) { MessageBox.Show(e.Message, "Siraj"); return 1; }
  }
}
