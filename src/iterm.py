"""iTerm2, through its own Python API. Reads a job from standard input and prints the state as JSON."""
import asyncio, json, sys
import iterm2

PARTS = ["foreground", "background", "bold", "link", "selection", "selected_text", "cursor", "cursor_text"] + [f"ansi_{i}" for i in range(16)]
KEYS = [p + "_color" + mode for p in PARTS for mode in ("", "_light", "_dark")]

def color(h): return iterm2.Color(*(int(h[i:i + 2], 16) for i in (1, 3, 5)))
def wanted(t):
    c = dict(foreground=t["foreground"], background=t["background"], bold=t["foreground"], link=t["ansi"][4], selection=t["selection"],
             selected_text=t["selectionText"], cursor=t["cursor"], cursor_text=t["cursorText"], **{f"ansi_{i}": x for i, x in enumerate(t["ansi"])})
    return {k: color(c[k.split("_color")[0]]) for k in KEYS}
def read(profile):
    out = {}
    for k in KEYS:
        v = getattr(profile, k, None)
        if v is not None: out[k] = v.get_dict()
    return out
def back(d):
    c = iterm2.Color(); c.from_dict(d); return c
async def paint(session, colors):
    change = iterm2.LocalWriteOnlyProfile()
    for k, v in colors.items(): getattr(change, "set_" + k)(v)
    await session.async_set_profile_properties(change)

async def main(connection):
    job = JOB
    app = await iterm2.async_get_app(connection)
    sessions = [s for w in app.terminal_windows for t in w.tabs for s in t.all_sessions]
    profiles = {p.guid: p for p in await iterm2.PartialProfile.async_query(connection)}
    default = (await iterm2.Profile.async_get_default(connection)).guid
    failed = 0
    if job["do"] == "use":
        if job["guid"] not in profiles: raise SystemExit("the theme is not installed in iTerm")
        await profiles[job["guid"]].async_make_default()
        for s in sessions:
            try: await paint(s, wanted(job["theme"]))
            except iterm2.RPCException: failed += 1
    elif job["do"] == "undo":
        was = job["was"]
        await profiles[was["default"]].async_make_default()
        usual = read(await profiles[was["default"]].async_get_full_profile())
        for s in sessions:
            try: await paint(s, {k: back(v) for k, v in was["sessions"].get(s.session_id, usual).items()})
            except iterm2.RPCException: failed += 1
    state = dict(default=(await iterm2.Profile.async_get_default(connection)).guid, before=default, names={g: p.name for g, p in profiles.items()}, count=len(sessions), failed=failed)
    if job["do"] == "status" and job.get("colors"):
        state["sessions"] = {s.session_id: read(await s.async_get_profile()) for s in sessions}
    print(json.dumps(state))

JOB = json.load(sys.stdin)
iterm2.run_until_complete(main)
