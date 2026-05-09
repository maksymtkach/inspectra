export async function fetchDataset(datasetId, recordId) {
  const params = new URLSearchParams();
  if (datasetId) params.set("datasetId", datasetId);
  if (recordId) params.set("recordId", recordId);
  const url = params.toString() ? `/api/dataset?${params.toString()}` : "/api/dataset";

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("Failed to load benchmark dataset");
  }

  return response.json();
}

export async function saveRecord(datasetId, recordId, payload) {
  const params = new URLSearchParams();
  if (datasetId) params.set("datasetId", datasetId);

  const response = await fetch(
    `/api/records/${encodeURIComponent(recordId)}${params.toString() ? `?${params.toString()}` : ""}`,
    {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    }
  );

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Failed to save record");
  }

  return data;
}

export async function fetchCleaningAudits() {
  const response = await fetch("/api/cleaning-audits");
  if (!response.ok) {
    throw new Error("Failed to load cleaning audits");
  }
  return response.json();
}

export async function fetchCleaningAudit(auditId) {
  const response = await fetch(`/api/cleaning-audits/${encodeURIComponent(auditId)}`);
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Failed to load cleaning audit");
  }
  return data;
}
