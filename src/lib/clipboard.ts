/** navigator.clipboard only exists on https and localhost, and WindPanel also runs on plain http. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const onCopy = (event: ClipboardEvent) => {
      event.clipboardData?.setData('text/plain', text);
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    document.addEventListener('copy', onCopy, true);
    const copied = document.execCommand('copy');
    document.removeEventListener('copy', onCopy, true);
    return copied;
  }
}
