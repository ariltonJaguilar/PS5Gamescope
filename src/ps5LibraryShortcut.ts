const openLibraryEvent = "cgs-ps5-open-library";
let pending = false;

export function requestPs5Library() {
  pending = true;
  window.dispatchEvent(new Event(openLibraryEvent));
}

// Navigation can mount the Home after the menu has dispatched the request.
export function onPs5LibraryRequested(open: () => void) {
  const receive = () => {
    if (!pending) return;
    pending = false;
    open();
  };
  window.addEventListener(openLibraryEvent, receive);
  receive();
  return () => window.removeEventListener(openLibraryEvent, receive);
}
