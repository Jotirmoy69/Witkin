declare module '*.svg' {
  const SvgComponent: React.ComponentType<{ color?: string; width?: number; height?: number }>;
  export default SvgComponent;
}