// Plays 10 seconds from a song's 30-second Deezer preview, then stops.
// One shared <audio> element, so starting a song stops the previous one.
// Browsers only allow sound after the player clicks, which is why this is
// always started from a button.

const LENGTH = 10; // seconds
const audio = new Audio();
audio.preload = "none";
let timer = null;
let current = null; // the button that's playing

function stop() {
  clearTimeout(timer);
  audio.pause();
  current?.classList.remove("playing");
  current?.setAttribute("aria-label", "play snippet");
  current = null;
}

export function toggleSnippet(url, button) {
  if (current === button) return stop();
  stop();
  current = button;
  button.classList.add("playing");
  button.setAttribute("aria-label", "stop snippet");
  audio.src = url;
  audio.addEventListener(
    "loadedmetadata",
    () => {
      // start a third of the way in: past the intro, into the hook
      audio.currentTime = Math.max(0, Math.min(audio.duration - LENGTH, audio.duration / 3));
      audio
        .play()
        .then(() => {
          // count the 10 s from when sound actually starts, not from the click
          clearTimeout(timer);
          timer = setTimeout(stop, LENGTH * 1000);
        })
        .catch(stop);
    },
    { once: true },
  );
  audio.load();
  timer = setTimeout(stop, 8000); // give up if the preview never loads
  audio.ontimeupdate = () => {
    if (!button.isConnected) stop(); // screen changed
  };
}

export { stop as stopSnippet };
