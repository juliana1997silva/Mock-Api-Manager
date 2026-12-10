
import EndpointForm from "../../../components/endpoints/endpoint-form";

type Props = {
  params: Promise<{
    id: string;
  }>;
};

export default async function EditEndpointPage({ params }: Props) {
  const { id } = await params;

  return <EndpointForm mode="edit" endpointId={id} />;
}
