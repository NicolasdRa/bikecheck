export type StampKind = 'registered' | 'stolen' | 'none' | 'no-holder';

const TEXT: Record<StampKind, [string, string]> = {
  registered: ['Registered', 'Shop-verified'],
  stolen: ['Stolen', 'Title frozen'],
  none: ['Not registered', 'No title found'],
  'no-holder': ['No holder', 'Title not held'],
};

export default function Stamp({ kind, small = false }: { kind: StampKind; small?: boolean }) {
  const [main, sub] = TEXT[kind];
  return (
    <span className={`stamp stamp-${kind}${small ? ' stamp-sm' : ''}`}>
      <strong>{main}</strong>
      {!small && <small>{sub}</small>}
    </span>
  );
}
