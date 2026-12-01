import { getContent } from "@/lib/site-content";
import { RichText } from "@/components/rich-text";

export const metadata = { title: "Privacy notice" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const { privacy } = await getContent("legal");
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 leading-relaxed">
      <h1 className="text-4xl">Privacy notice</h1>
      <RichText text={privacy} className="mt-2" />
    </div>
  );
}
