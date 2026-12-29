export function EmblemIcon({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <img
      src="/assets/aistudio/Logo_B__C_ng_an_VN_2f7e4b83.png"
      alt="Logo Công an Nhân dân Việt Nam"
      className={`object-contain select-none ${className}`}
      referrerPolicy="no-referrer"
    />
  );
}
