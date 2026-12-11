import { browser } from "./shared/browser.js";
import { getSite, isEnabled, watchSettings } from "./shared/settings.js";
import { CHECK_PAGE } from "./shared/tab.js";
import { getTextEdit, isEditTrigger } from "./shared/typography.js";

const TEXT_BLOCKS = "blockquote, dd, div, dt, h1, h2, h3, h4, h5, h6, li, p, pre, td, th";
const origin = getSite(location.href)?.origin;
let enabled = false;
let applyingEdit = false;

watchSettings(browser.storage, (settings) => {
  enabled = isEnabled(settings, origin);
}, (error) => {
  enabled = false;
  console.warn("Smart Typography could not load settings", error);
});

browser.runtime.onMessage.addListener((message) => {
  if (message?.type === CHECK_PAGE) return Promise.resolve(true);
  return undefined;
});

document.addEventListener("beforeinput", (event) => {
  if (
    !enabled || applyingEdit || !event.isTrusted || !event.cancelable ||
    event.defaultPrevented || event.isComposing || event.inputType !== "insertText" ||
    !isEditTrigger(event.data)
  ) return;

  const editor = event.target;
  const context = getContext(editor);
  if (!context) return;
  const edit = getTextEdit(context.before, event.data, context.collapsed);
  if (!edit) return;

  // A single native edit preserves undo and sends the replacement to the page's input listeners.
  const restore = context.selectPrevious(edit.remove);
  if (!restore) return;
  applyingEdit = true;
  try {
    if (document.execCommand("insertText", false, edit.insert)) event.preventDefault();
    else restore();
  } catch {
    restore();
  } finally {
    applyingEdit = false;
  }
});

function getContext(editor) {
  if (editor instanceof HTMLInputElement || editor instanceof HTMLTextAreaElement) {
    if (
      editor.readOnly || editor.disabled ||
      (editor instanceof HTMLInputElement && editor.type !== "text" && editor.type !== "search")
    ) return null;

    const { selectionStart: start, selectionEnd: end, selectionDirection: direction, value } = editor;
    if (start === null || end === null) return null;
    return {
      before: value.slice(0, start),
      collapsed: start === end,
      selectPrevious(text) {
        if (text) editor.setSelectionRange(start - text.length, end);
        return () => editor.setSelectionRange(start, end, direction);
      },
    };
  }

  if (!editor.isContentEditable) return null;
  const selection = editor.ownerDocument.getSelection();
  if (!selection?.rangeCount) return null;
  const original = selection.getRangeAt(0).cloneRange();
  if (!editor.contains(original.commonAncestorContainer)) return null;
  return {
    before: getRichTextBefore(editor, original),
    collapsed: original.collapsed,
    selectPrevious(text) {
      function restore() {
        selection.removeAllRanges();
        selection.addRange(original);
      }
      if (!text) return restore;

      // Extend the selection the way the editor would, including across inline markup.
      for (let i = 0; i < text.length; i++) selection.modify("extend", "backward", "character");
      if (selection.toString() === text && editor.contains(selection.focusNode)) return restore;

      restore();
      return null;
    },
  };
}

function getRichTextBefore(editor, selectionRange) {
  const { startContainer, startOffset } = selectionRange;
  const element = startContainer.nodeType === Node.ELEMENT_NODE ? startContainer : startContainer.parentElement;
  const block = element.closest(TEXT_BLOCKS);
  const scope = block && editor.contains(block) ? block : editor;
  const prefix = selectionRange.cloneRange();
  prefix.selectNodeContents(scope);
  prefix.setEnd(startContainer, startOffset);

  // Range.toString() does not include line breaks from BR elements.
  for (const lineBreak of scope.querySelectorAll("br")) {
    if (prefix.comparePoint(lineBreak, 0) > 0) break;
    if (prefix.isPointInRange(lineBreak, 0)) prefix.setStartAfter(lineBreak);
  }
  return prefix.toString();
}
