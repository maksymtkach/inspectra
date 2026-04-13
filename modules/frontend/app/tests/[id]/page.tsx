interface TestPageProps {
  params: { id: string };
}

export default function TestPage({ params }: TestPageProps) {
  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">Test {params.id}</h1>
      {/* TODO: fetch test by ID and render questions */}
      <p className="text-gray-500">Test details will appear here.</p>
    </div>
  );
}
