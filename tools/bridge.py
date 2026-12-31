"""只向离线构建注入存档桥。python tools/bridge.py 可单独运行它的边界测试。"""
from contextlib import contextmanager, ExitStack
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "src/sheet"


@contextmanager
def _stage(target: Path, content: bytes, original=None):
    if original is None:
        with target.open("xb") as stream:
            stream.write(content)
    else:
        if target.read_bytes() != original:
            raise RuntimeError(f"{target} 已另行修改，请重新构建")
        target.write_bytes(content)
    try:
        yield
    finally:
        if target.read_bytes() != content:
            raise RuntimeError(f"构建时 {target} 已另行修改，已保留现场")
        if original is None:
            target.unlink()
        else:
            target.write_bytes(original)


@contextmanager
def inject_bridge(sheet: Path):
    app = sheet / "components/home-client-app.tsx"
    source = app.read_bytes()
    patched = source
    # 只从 React 传入实际激活的存档和加载状态。持久化、队列和消息协议留在桥内。
    for old, new in (
        ('import { saveCharacterSheet } from "@/character/storage/character-save-storage"',
         'import { autosaveDeskSheet as saveCharacterSheet, deskSaveChanged } from "@/app/bridge"'),
        ('  // 自动保存当前角色数据',
         '  useEffect(() => deskSaveChanged(currentCharacterId, isLoading), [currentCharacterId, isLoading])\n\n'
         '  // 自动保存当前角色数据'),
        ('  if (!isClient) {',
         '  useEffect(() => {\n'
         '    if (window.parent !== window && isClient && (!isLoading || migrationError))\n'
         '      window.parent.postMessage("dlht:painted", location.protocol === "file:" ? "*" : location.origin)\n'
         '  }, [isClient, isLoading, migrationError])\n\n'
         '  if (!isClient) {'),
        ('      // 页面切换快捷键（无修饰键）',
         '      if (event.defaultPrevented || (event.target instanceof Element && event.target.closest(".dlh-shelf"))) return\n'
         '      // 页面切换快捷键（无修饰键）'),
    ):
        if patched.count(old.encode()) != 1:
            raise RuntimeError(f"无法定位车卡器自动保存入口，请检查 fork 版本：{old}")
        patched = patched.replace(old.encode(), new.encode())
    with ExitStack() as stack:
        for name in ("bridge.ts", "desk-resources.ts"):
            stack.enter_context(_stage(sheet / "app" / name, (SOURCE / name).read_bytes()))
        stack.enter_context(_stage(app, patched, source))
        yield


if __name__ == "__main__":
    fork = ROOT / "DeadLockHeart-CharacterSheet"
    test = "bridge.test.ts"
    with inject_bridge(fork), _stage(fork / "app" / test, (SOURCE / test).read_bytes()):
        subprocess.run(["node", "node_modules/vitest/vitest.mjs", "run", "app/" + test], cwd=fork, check=True)
