import Image from "next/image";

export default function AvatarImage({ src, alt, size = 80, priority = false }) {
  if (!src) {
    return null;
  }

  return (
    <div className="avatar relative overflow-hidden rounded-full">
      <Image
        src={src}
        alt={alt}
        width={size}
        height={size}
        priority={priority}
      />
    </div>
  );
}
