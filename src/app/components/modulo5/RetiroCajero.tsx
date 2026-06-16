import TellerOperation from './TellerOperation';
export default function RetiroCajero({ navigate, clienteId }: { navigate: (screen: string, id?: string) => void; clienteId: string | null }) {
  return <TellerOperation operation="WITHDRAWAL" navigate={navigate} customerId={clienteId} />;
}
