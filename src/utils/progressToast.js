import { createElement } from "react";
import toast from "react-hot-toast";
import ProgressToast from "../components/ProgressToast.jsx";

// Runs `task(report)` while showing a progress toast; report({ current, total, message, currentFileName }).
export async function withProgressToast(id, task) {
  // Work started before the task settled can still report afterwards (Promise.all rejects on the
  // first failure while its other promises run on). Such a report would re-create the toast we
  // just dismissed, and with duration: Infinity nothing would ever take it away again.
  let settled = false;
  const report = (progress) => {
    if (settled) return;
    toast.custom(createElement(ProgressToast, { currentFileName: "", ...progress }), { id, duration: Infinity });
  };
  try {
    return await task(report);
  } finally {
    settled = true;
    toast.dismiss(id);
  }
}
