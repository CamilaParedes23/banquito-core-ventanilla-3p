import TellerOperation from './TellerOperation';
export default function DepositoCajero({ navigate, clienteId }: { navigate: (screen: string, id?: string) => void; clienteId: string | null }) {
  return <TellerOperation operation="DEPOSIT" navigate={navigate} customerId={clienteId} />;
}
