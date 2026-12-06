import React from "react";
import { LuMoon } from "react-icons/lu";
import { MdOutlineWbSunny } from "react-icons/md";

export default function ThemeController({
  size = 9,
  themeName = "pastel-dark",
}) {
  return (
    <label className="swap swap-rotate">
      {/* this hidden checkbox controls the state */}
      <input type="checkbox" className="theme-controller" value={themeName} />

      {/* sun icon */}
      <MdOutlineWbSunny
        className={`swap-off h-${size} w-${size} fill-current`}
      />

      {/* moon icon */}
      <LuMoon className={`swap-on h-${size} w-${size} fill-current`} />
    </label>
  );
}
