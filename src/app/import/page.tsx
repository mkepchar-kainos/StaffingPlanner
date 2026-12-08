import { PageHeader } from "@/components/ui";
import { ImportForm } from "./import-form";

export default function ImportPage() {
  return (
    <>
      <PageHeader title="CSV import" />
      <ImportForm />
    </>
  );
}
