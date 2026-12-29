export type DownloadFile = { filename: string; content: string; type?: string };
export function downloadFile({
  filename,
  content,
  type = 'text/plain;charset=utf-8',
}: DownloadFile) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
