export function JsonLd({ data }: { data: { "@context": string; "@graph": Record<string, unknown>[] } }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
