import React from "react";
import { FiMoon } from "react-icons/fi";
import { MdOutlineWbSunny } from "react-icons/md";

export default function ThemeController({
  size = 10,
  themeName = "pastel-dark",
}) {
  return (
    <label className="swap swap-rotate">
      {/* this hidden checkbox controls the state */}
      <input type="checkbox" className="theme-controller" value={themeName} />

      {/* sun icon */}
      <MdOutlineWbSunny className={`swap-off  text-2xl shrink-0`} />

      {/* moon icon */}
      <FiMoon className={`swap-on text-2xl shrink-0`} />
    </label>
  );
}
