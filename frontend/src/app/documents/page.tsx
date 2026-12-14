import type { Metadata } from "next";
import { AppShell } from "@/components/AppShell";
import { DocumentsList } from "@/components/DocumentsList";

export const metadata: Metadata = { title: "My documents" };

export default function DocumentsPage() {
  return (
    <AppShell>
      <DocumentsList />
    </AppShell>
  );
}
