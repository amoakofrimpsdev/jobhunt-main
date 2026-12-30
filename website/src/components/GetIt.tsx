"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};
const os = () => (/windows/i.test(navigator.userAgent) ? "windows" : /iphone|ipad|android/i.test(navigator.userAgent) || (/mac/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? "phone" : "mac");

/** The one download button, for the computer it is seen on. A phone cannot run the app, so it goes to the details. */
export function GetIt({ version }: { version: { mac?: string; windows?: string } }) {
  const on = useSyncExternalStore(never, os, () => "mac");
  if (on === "phone") return <a href="#download" className="btn btn-ink">Get it for Mac or Windows</a>;
  const win = on === "windows";
  return <a href={`/download/${on}`} rel="nofollow" className="btn btn-ink">Download for {win ? "Windows" : "Mac"}<span className="font-normal text-white/70">{(win ? version.windows : version.mac) ?? ""}</span></a>;
}
