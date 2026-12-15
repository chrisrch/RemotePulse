export default function Page({ title }: { title: string }) {
  return (
    <section className="space-y-2">
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="text-sm text-gray-500">TODO: implement screen</p>
    </section>
  );
}
