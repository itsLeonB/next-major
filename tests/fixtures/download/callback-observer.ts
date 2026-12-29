declare global {
  interface Window {
    __nextmajorDownloadCallbacks?: { started: number; finished: number[] };
  }
}

function callbacks() {
  return (window.__nextmajorDownloadCallbacks ??= { started: 0, finished: [] });
}
export function beginDownloadCallback() {
  return ++callbacks().started;
}
export function finishDownloadCallback(id: number) {
  callbacks().finished.push(id);
}
