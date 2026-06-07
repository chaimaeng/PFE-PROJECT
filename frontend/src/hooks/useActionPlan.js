import { useState, useEffect, useCallback } from 'react';
import { getApiBaseUrl } from '../utils/api';

const API_BASE = getApiBaseUrl();

export function useActionPlan(bu, dept) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const url = bu && dept
    ? `${API_BASE}/api/action-plans/${encodeURIComponent(bu)}/${encodeURIComponent(dept)}`
    : null;

  const fetchItems = useCallback(async () => {
    if (!url) return;
    setLoading(true);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setItems(await res.json());
      setError(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [url]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const addItem = async (data) => {
    if (!url) return;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const item = await res.json();
    setItems((prev) => [...prev, item]);
    return item;
  };

  const updateItem = async (id, data) => {
    if (!url) return;
    const res = await fetch(`${url}/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const updated = await res.json();
    setItems((prev) => prev.map((i) => (i.id === id ? updated : i)));
    return updated;
  };

  const deleteItem = async (id) => {
    if (!url) return;
    await fetch(`${url}/${id}`, { method: 'DELETE' });
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  return { items, loading, error, addItem, updateItem, deleteItem, refetch: fetchItems };
}
