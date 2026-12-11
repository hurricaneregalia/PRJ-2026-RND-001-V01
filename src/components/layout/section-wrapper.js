import React from "react";

export default function SectionWrapper({
  children,
  className = "grid grid-cols-1 gap-10 bg-base-100 p-6 rounded-4xl",
  secId = "sectionId",
}) {
  return (
    <div className={className} id={secId}>
      {children}
    </div>
  );
}
