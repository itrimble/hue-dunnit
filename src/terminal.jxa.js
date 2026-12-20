// Apple Terminal, through its own scripting. Run by osascript: terminal.jxa.js <job.json>
ObjC.import('AppKit');
const ANSI = ['Black', 'Red', 'Green', 'Yellow', 'Blue', 'Magenta', 'Cyan', 'White'];
function color(hex) {
  const n = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  return $.NSKeyedArchiver.archivedDataWithRootObjectRequiringSecureCodingError($.NSColor.colorWithSRGBRedGreenBlueAlpha(n[0], n[1], n[2], 1), false, null);
}
function file(t, like, path) {
  const sets = $.NSUserDefaults.alloc.initWithSuiteName('com.apple.Terminal').dictionaryForKey('Window Settings');
  const own = like ? sets.objectForKey(like) : null, d = $.NSMutableDictionary.alloc.init;
  if (own && !own.isNil()) for (const k of ['Font', 'FontAntialias', 'FontHeightSpacing', 'FontWidthSpacing', 'columnCount', 'rowCount', 'ShowRepresentedURLPathInTitle', 'ShowShellCommandInTitle']) { const v = own.objectForKey(k); if (!v.isNil()) d.setObjectForKey(v, k); }
  const put = (k, v) => d.setObjectForKey(v, k);
  put('name', $(t.name)); put('type', $('Window Settings')); put('ProfileCurrentVersion', $(2.09)); put('DynamicANSIForegroundColors', $.NSNumber.numberWithBool(false));
  put('BackgroundColor', color(t.background)); put('TextColor', color(t.foreground)); put('TextBoldColor', color(t.foreground)); put('CursorColor', color(t.cursor)); put('SelectionColor', color(t.selection));
  t.ansi.forEach((c, i) => put(`ANSI${i > 7 ? 'Bright' : ''}${ANSI[i % 8]}Color`, color(c)));
  if (!d.writeToFileAtomically($(path), true)) throw new Error('could not write ' + path);
}
function run(argv) {
  const job = JSON.parse($.NSString.stringWithContentsOfFileEncodingError($(argv[0]), $.NSUTF8StringEncoding, null).js), app = Application('Terminal');
  if (!app.running()) { if (job.do === 'status') return JSON.stringify({ running: false }); app.launch(); delay(1); }
  // Terminal can list a window that no longer exists, so anything that will not answer is skipped.
  const windows = () => { const out = []; for (let i = 0; i < app.windows.length; i++) try { const w = app.windows[i], id = w.id(); if (w.tabs.length) out.push({ id, w: app.windows.byId(id) }); } catch (e) {} return out; };
  const names = () => app.settingsSets.name(), tabs = () => windows().flatMap(({ id, w }) => Array.from({ length: w.tabs.length }, (_, i) => ({ key: `${id}/${i}`, tab: w.tabs[i] })));
  const status = () => ({ running: true, default: app.defaultSettings.name(), startup: app.startupSettings.name(), sets: names(), tabs: Object.fromEntries(tabs().map(x => [x.key, x.tab.currentSettings.name()])) });
  if (job.do === 'files') { for (const t of job.themes) file(t, job.like, `${job.dir}/${t.name}.terminal`); return '{}'; }
  if (job.do === 'use') { const s = app.settingsSets.byName(job.name); if (!names().includes(job.name)) throw new Error(`${job.name} is not installed in Terminal`); app.defaultSettings = s; app.startupSettings = s; for (const x of tabs()) x.tab.currentSettings = s; }
  if (job.do === 'undo') { app.defaultSettings = app.settingsSets.byName(job.was.default); app.startupSettings = app.settingsSets.byName(job.was.startup); for (const x of tabs()) x.tab.currentSettings = app.settingsSets.byName(job.was.tabs[x.key] || job.was.default); }
  if (job.do === 'close') for (const { id, w } of windows()) { // only windows that are new, show one of these themes and sit at a prompt
    if (job.keep.includes(id) || !job.names.includes(w.tabs[0].currentSettings.name())) continue;
    for (let i = 0; i < 60 && w.tabs[0].busy(); i++) delay(0.25);
    if (!w.tabs[0].busy()) w.close({ saving: 'no' });
  }
  return JSON.stringify({ ...status(), windows: windows().map(x => x.id) });
}
