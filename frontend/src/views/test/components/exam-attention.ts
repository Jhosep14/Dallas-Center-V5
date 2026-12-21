// A browser cannot cancel switching tabs or minimizing its window. Remember the
// departure and display the warning once the exam is visible and focused again.
export function subscribeExamAttention(onReturn: () => void) {
  let leftExam = false;
  const away = () => {
    leftExam = true;
  };
  const returned = () => {
    if (leftExam && !document.hidden && document.hasFocus()) {
      leftExam = false;
      onReturn();
    }
  };
  const visibility = () => (document.hidden ? away() : returned());
  window.addEventListener("blur", away);
  window.addEventListener("focus", returned);
  document.addEventListener("visibilitychange", visibility);
  return () => {
    window.removeEventListener("blur", away);
    window.removeEventListener("focus", returned);
    document.removeEventListener("visibilitychange", visibility);
  };
}
