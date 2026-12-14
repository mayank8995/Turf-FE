import { useNavigate } from "react-router-dom";
import { createTurf } from "../api";
import TurfForm from "../components/TurfForm.jsx";

export default function AddTurfPage() {
  const navigate = useNavigate();

  return (
    <div className="narrow">
      <h1>Add a turf</h1>
      <p className="muted">
        List your turf so players nearby can find and book it.
      </p>
      <TurfForm
        submitLabel="Add turf"
        onCancel={() => navigate(-1)}
        onSubmit={async (values) => {
          const turf = await createTurf(values);
          navigate("/my-turfs", {
            state: { flash: `“${turf.name}” has been added.` },
          });
        }}
      />
    </div>
  );
}
