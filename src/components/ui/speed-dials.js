"use client";

import Link from "next/link";
import { BiMenu } from "react-icons/bi";
import ThemeController from "./theme-controller";

function closeSpeedDial(event) {
  const fab = event.currentTarget.closest(".fab");
  const activeElement = document.activeElement;

  if (
    fab &&
    activeElement instanceof HTMLElement &&
    fab.contains(activeElement)
  ) {
    activeElement.blur();
  }
}

export default function SpeedDials({ menus = [], secondaryMenus = [] }) {
  return (
    <div className="lg:hidden block">
      <div className="fab">
        <div
          tabIndex={0}
          role="button"
          className="btn btn-lg btn-circle btn-primary border border-base-100 shadow-xl"
        >
          <BiMenu />
        </div>

        <div className="fab-close">
          <span className="btn btn-circle btn-lg btn-error  border border-base-100 shadow-xl">
            ✕
          </span>
        </div>

        {menus.map((menu, index) => (
          <div key={index}>
            <Link
              href={menu.href}
              className="btn cursor-pointer text-primary bg-primary-content border-none"
              data-tip={menu.title}
              onClick={closeSpeedDial}
            >
              <span className="is-drawer-close:hidden">{menu.title}</span>
              <span>{menu.icon}</span>
            </Link>
          </div>
        ))}

        <hr className="my-2.5" />

        {secondaryMenus.map((menu, index) => (
          <div key={index}>
            <Link
              href={menu.href}
              className="btn cursor-pointer text-primary bg-primary-content border-none"
              data-tip={menu.title}
              onClick={closeSpeedDial}
            >
              <span className="is-drawer-close:hidden">{menu.title}</span>
              <span>{menu.icon}</span>
            </Link>
          </div>
        ))}
        <div className="btn cursor-pointer text-primary bg-primary-content border-none flex gap-2 items-center">
          <span>Tema</span> <ThemeController />
        </div>
      </div>
    </div>
  );
}
