"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { seedUsers } from "@/lib/admin";
import { shrinkPhoto } from "@/lib/image";
import { useLoad } from "@/lib/useLoad";
import { RequirePerm } from "@/components/Shell";
import { EMPTY_SEED_USER, SeedUserForm } from "@/components/SeedUserForm";
import { ErrorBox, Loading, PageHeader } from "@/components/ui";

interface Picked {
  blob: Blob;
  url: string;
}

export default function NewSeedUserPage() {
  const router = useRouter();
  const { data, error, reload } = useLoad(() => seedUsers.list(), []);
  const [photos, setPhotos] = useState<Picked[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);

  // Free the preview URLs when leaving the page.
  const latest = useRef(photos);
  useEffect(() => { latest.current = photos; }, [photos]);
  useEffect(() => () => latest.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  function remove(i: number) {
    URL.revokeObjectURL(photos[i].url);
    setPhotos((ps) => ps.filter((_, j) => j !== i));
  }

  async function pick(files: FileList | null) {
    if (!files?.length) return;
    setPhotoError(null);
    setReading(true);
    const added: Picked[] = [];
    try {
      for (const f of Array.from(files).slice(0, 9 - photos.length)) {
        const blob = await shrinkPhoto(f);
        added.push({ blob, url: URL.createObjectURL(blob) });
      }
    } catch (e) {
      setPhotoError(e instanceof Error ? e.message : String(e));
    } finally {
      setPhotos((p) => [...p, ...added]);
      setReading(false);
    }
  }

  function move(i: number, to: number) {
    setPhotos((p) => {
      const next = [...p];
      const [x] = next.splice(i, 1);
      next.splice(to, 0, x);
      return next;
    });
  }

  return (
    <RequirePerm perm="seed_users.manage">
      <PageHeader title="Add seed user" subtitle="They show up in discovery like a member once saved." />
      {error && <ErrorBox error={error} onRetry={reload} />}
      {!data ? <Loading /> : (
        <SeedUserForm
          initial={EMPTY_SEED_USER}
          cities={data.cities}
          submitLabel="Add seed user"
          extraProblems={photos.length === 0 ? ["Add at least one photo."] : []}
          onCancel={() => router.push("/seed-users")}
          onSubmit={async (d) => {
            const created = await seedUsers.create(d, photos.map((p) => p.blob));
            router.push(`/seed-users/${created.user_id}`);
          }}
        >
          <div className="card stack">
            <h3>Photos <span className="muted small">(1 to 9; the first is the public preview)</span></h3>
            <div className="photo-strip">
              {photos.map((p, i) => (
                <div key={p.url} className="photo-thumb">
                  <img src={p.url} alt="" className={i === 0 ? "photo-main" : undefined} />
                  <div className="row gap-sm">
                    {i === 0 ? <span className="muted small">Main</span> : <button type="button" className="btn btn-sm" onClick={() => move(i, 0)}>Make main</button>}
                    <button type="button" className="btn btn-sm btn-danger" onClick={() => remove(i)}>Remove</button>
                  </div>
                </div>
              ))}
            </div>
            <label className="row gap-sm">
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={reading || photos.length >= 9}
                onChange={(e) => { void pick(e.target.files); e.target.value = ""; }} />
              {reading && <span className="muted small">Preparing photos…</span>}
            </label>
            {photoError && <ErrorBox error={photoError} />}
          </div>
        </SeedUserForm>
      )}
    </RequirePerm>
  );
}
