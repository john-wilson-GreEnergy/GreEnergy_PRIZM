const circuits: Record<string, readonly string[]> = {
  BHE0020: ['12A4','12A3','12A2','12A1','12B4','12B3','12B2','12B1'],
  BHE0021: ['22B4','22B3','22B2','22B1','22A4','22A3','22A2','22A1'],
};

export function arrayCircuit(station: unknown, array: unknown): string | undefined {
  const code = typeof station === 'string' ? /(?:^|\s\/\s)(BHE002[01])(?:$|\s*[·/]|-\d+$)/i.exec(station.trim())?.[1]?.toUpperCase() : undefined;
  const index = typeof array === 'number' || typeof array === 'string' ? Number(array) : NaN;
  return code && Number.isInteger(index) && index >= 1 && index <= 8 ? circuits[code][index - 1] : undefined;
}

export function withArrayCircuit(label: string, station: unknown, array: unknown): string {
  const circuit = arrayCircuit(station, array);
  return circuit && !label.includes(circuit) ? `${label} · ${circuit}` : label;
}

/** Decorate existing human-readable locations without changing their underlying IDs. */
export function labelArrayReferences(label:string, station:unknown):string {
  return label.replace(/\b(Array\s+(0?[1-8]))\b(?!\s*[·/]\s*(?:12|22)[AB][1-4]\b)/gi,
    (match,_label,array)=>withArrayCircuit(match,station,array));
}
