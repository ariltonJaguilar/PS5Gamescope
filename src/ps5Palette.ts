export const PS5_PALETTE = {
  bg: "radial-gradient(ellipse at 75% 0%, #26449a 0%, #0c1534 50%, #05070f 100%)",
  panel: "#152043",
  text: "#fff",
  sub: "#a9b4cc",
  accent: "#fff",
  accentText: "#000",
  sale: "#f5c518",
  font: '"Segoe UI", Motiva Sans, Arial, sans-serif',
  radius: 14,
  ring: (selected: boolean) => selected ? { boxShadow: "0 0 0 3px #fff, 0 12px 30px rgba(0,0,0,.6)" } : {},
};
