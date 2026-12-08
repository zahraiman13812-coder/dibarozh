declare module '*.cjs' {
  const QRCode: new (version: number, level: number) => {
    addData(value: string): void; make(): void; getModuleCount(): number; isDark(row: number, col: number): boolean;
  };
  export default QRCode;
}
