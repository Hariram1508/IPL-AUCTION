const PageBackground = () => {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-black">
      {/* Subtle monochrome atmospheric blurs per THEME.md */}
      <div className="absolute -top-32 left-1/2 -translate-x-1/2 h-96 w-96 rounded-full bg-white/[0.03] blur-[130px]" />
      <div className="absolute bottom-0 right-1/4 h-96 w-96 rounded-full bg-slate-400/[0.03] blur-[130px]" />
      {/* Subtle dot grid */}
      <div
        className="absolute inset-0 opacity-[0.12]"
        style={{
          backgroundImage:
            "radial-gradient(rgba(255,255,255,0.22) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />
    </div>
  );
};

export default PageBackground;
