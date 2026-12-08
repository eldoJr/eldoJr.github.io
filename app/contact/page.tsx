import type { Metadata } from "next";
import { ContactPage } from "../../components/contact/ContactPage";
import "./contact.css";

export const metadata: Metadata = {
  title: "Contact — StudioBench",
  description: "Write to Eldo Jr. about a product, a site, a design or an idea still taking shape.",
};

export default function Page() {
  return <ContactPage />;
}
