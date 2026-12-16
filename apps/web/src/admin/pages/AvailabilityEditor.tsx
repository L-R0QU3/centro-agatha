import {
  type AdminTherapist,
  type AvailabilityRuleInput,
  availabilityInputSchema,
  exceptionInputSchema,
  type Modality,
  MODALITY_LABELS,
  toZonedParts,
} from "@centro-agatha/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarOff, Plus, Save, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Link } from "react-router";
import { Field, FormAlert, Select, TextInput } from "../../components/forms";
import { Button } from "../../components/ui";
import { adminApi } from "../api";
import { describeError, type PathErrors, pathErrors } from "../errors";
import { formatIsoDay } from "../format";
import { adminKeys } from "../hooks";
import { EmptyState, Panel, SuccessNotice, WEEKDAYS } from "../ui";

type Rule = Omit<AvailabilityRuleInput, "modality"> & { modality: Modality | null; key: string };

/** Lunes primero, domingo al final (como en el sitio). */
const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

let counter = 0;
const newKey = () => `r${++counter}`;

export function AvailabilityEditor({ therapist }: { therapist: AdminTherapist }) {
  const queryClient = useQueryClient();
  const [rules, setRules] = useState<Rule[]>(() =>
    therapist.rules.map((r) => ({ ...r, key: r.id })),
  );
  const [errors, setErrors] = useState<PathErrors>({});
  const [saved, setSaved] = useState(false);

  const refresh = (result?: AdminTherapist) => {
    if (result) queryClient.setQueryData(adminKeys.therapist(result.id), result);
    void queryClient.invalidateQueries({ queryKey: adminKeys.therapists });
    void queryClient.invalidateQueries({ queryKey: ["slots"] });
  };

  const save = useMutation({
    mutationFn: (input: { rules: AvailabilityRuleInput[] }) =>
      adminApi.saveAvailability(therapist.id, input),
    onSuccess: (result) => {
      refresh(result);
      setRules(result.rules.map((r) => ({ ...r, key: r.id })));
      setSaved(true);
    },
    onError: (error) => setErrors(describeError(error).fields),
  });

  const update = (key: string, patch: Partial<Rule>) => {
    setSaved(false);
    setRules((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.reset();
    const payload = { rules: rules.map(({ key: _key, ...r }) => r) };
    const parsed = availabilityInputSchema.safeParse(payload);
    if (!parsed.success) {
      setErrors(pathErrors(parsed.error.issues));
      return;
    }
    setErrors({});
    save.mutate(parsed.data);
  };

  const modalityOptions = therapist.data.modalities;
  const message = describeError(save.error).message;

  return (
    <div className="space-y-6">
      <form noValidate onSubmit={submit}>
        <Panel
          title="Horario semanal"
          actions={
            <Button
              variant="secondary"
              className="px-3 py-2 text-sm"
              onClick={() => {
                setSaved(false);
                setRules((rs) => [
                  ...rs,
                  {
                    key: newKey(),
                    weekday: 1,
                    startTime: "09:00",
                    endTime: "13:00",
                    modality: null,
                    slotMinutes: 50,
                    bufferMinutes: 10,
                  },
                ]);
              }}
            >
              <Plus aria-hidden="true" className="h-4 w-4" />
              Agregar bloque
            </Button>
          }
        >
          <p className="mb-4 text-sm text-plum/70">
            Cada bloque se divide en sesiones (duración + descanso). Los cambios no afectan citas ya
            agendadas.
          </p>
          {rules.length === 0 ? (
            <EmptyState>Sin horario: este terapeuta no recibe reservas en línea.</EmptyState>
          ) : (
            <ul className="space-y-3">
              {[...rules]
                .map((rule, index) => ({ rule, index }))
                .sort(
                  (a, b) =>
                    WEEKDAY_ORDER.indexOf(a.rule.weekday) - WEEKDAY_ORDER.indexOf(b.rule.weekday) ||
                    a.rule.startTime.localeCompare(b.rule.startTime),
                )
                .map(({ rule, index }) => {
                  const err = (field: string) => errors[`rules.${index}.${field}`];
                  return (
                    <li
                      key={rule.key}
                      className="grid grid-cols-2 items-end gap-3 rounded-xl bg-blush/60 p-3 sm:grid-cols-3 lg:grid-cols-[1.2fr_1fr_1fr_1.2fr_0.8fr_0.8fr_auto]"
                    >
                      <Field label="Día" error={err("weekday")}>
                        {(p) => (
                          <Select
                            {...p}
                            value={rule.weekday}
                            onChange={(e) => update(rule.key, { weekday: Number(e.target.value) })}
                          >
                            {WEEKDAY_ORDER.map((d) => (
                              <option key={d} value={d}>
                                {WEEKDAYS[d]}
                              </option>
                            ))}
                          </Select>
                        )}
                      </Field>
                      <Field label="Desde" error={err("startTime")}>
                        {(p) => (
                          <TextInput
                            {...p}
                            invalid={p["aria-invalid"]}
                            type="time"
                            step={300}
                            value={rule.startTime}
                            onChange={(e) => update(rule.key, { startTime: e.target.value })}
                          />
                        )}
                      </Field>
                      <Field label="Hasta" error={err("endTime")}>
                        {(p) => (
                          <TextInput
                            {...p}
                            invalid={p["aria-invalid"]}
                            type="time"
                            step={300}
                            value={rule.endTime}
                            onChange={(e) => update(rule.key, { endTime: e.target.value })}
                          />
                        )}
                      </Field>
                      <Field label="Modalidad" error={err("modality")}>
                        {(p) => (
                          <Select
                            {...p}
                            value={rule.modality ?? ""}
                            onChange={(e) =>
                              update(rule.key, {
                                modality: (e.target.value || null) as Modality | null,
                              })
                            }
                          >
                            <option value="">Cualquiera</option>
                            {modalityOptions.map((m) => (
                              <option key={m} value={m}>
                                {MODALITY_LABELS[m].es}
                              </option>
                            ))}
                          </Select>
                        )}
                      </Field>
                      <Field label="Sesión (min)" error={err("slotMinutes")}>
                        {(p) => (
                          <TextInput
                            {...p}
                            invalid={p["aria-invalid"]}
                            type="number"
                            min={15}
                            max={180}
                            value={rule.slotMinutes}
                            onChange={(e) =>
                              update(rule.key, { slotMinutes: Number(e.target.value) })
                            }
                          />
                        )}
                      </Field>
                      <Field label="Pausa (min)" error={err("bufferMinutes")}>
                        {(p) => (
                          <TextInput
                            {...p}
                            invalid={p["aria-invalid"]}
                            type="number"
                            min={0}
                            max={60}
                            value={rule.bufferMinutes}
                            onChange={(e) =>
                              update(rule.key, { bufferMinutes: Number(e.target.value) })
                            }
                          />
                        )}
                      </Field>
                      <Button
                        variant="ghost"
                        className="px-2 py-3 text-rose-800"
                        onClick={() => {
                          setSaved(false);
                          setRules((rs) => rs.filter((r) => r.key !== rule.key));
                        }}
                        aria-label={`Quitar bloque del ${WEEKDAYS[rule.weekday]} ${rule.startTime}`}
                      >
                        <Trash2 aria-hidden="true" className="h-5 w-5" />
                      </Button>
                    </li>
                  );
                })}
            </ul>
          )}
          <div className="mt-5 space-y-3">
            {saved && (
              <SuccessNotice>
                Horario guardado. La agenda pública ya usa el nuevo horario.
              </SuccessNotice>
            )}
            {message && <FormAlert>{message}</FormAlert>}
            <Button type="submit" disabled={save.isPending}>
              <Save aria-hidden="true" className="h-4 w-4" />
              {save.isPending ? "Guardando…" : "Guardar horario"}
            </Button>
          </div>
        </Panel>
      </form>

      <ExceptionsPanel therapist={therapist} onChange={refresh} />
    </div>
  );
}

function ExceptionsPanel({
  therapist,
  onChange,
}: {
  therapist: AdminTherapist;
  onChange: (result?: AdminTherapist) => void;
}) {
  const queryClient = useQueryClient();
  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<PathErrors>({});
  const [conflicts, setConflicts] = useState<number | null>(null);
  const today = toZonedParts(new Date()).date;

  const reload = () => {
    void queryClient.invalidateQueries({ queryKey: adminKeys.therapist(therapist.id) });
    onChange();
  };

  const add = useMutation({
    mutationFn: () => adminApi.addException(therapist.id, { date, reason: reason || undefined }),
    onSuccess: (result) => {
      setConflicts(result.conflicts);
      setDate("");
      setReason("");
      reload();
    },
    onError: (error) => setErrors(describeError(error).fields),
  });
  const remove = useMutation({
    mutationFn: (exceptionId: string) => adminApi.deleteException(therapist.id, exceptionId),
    onSuccess: reload,
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    add.reset();
    setConflicts(null);
    const parsed = exceptionInputSchema.safeParse({ date, reason: reason || undefined });
    if (!parsed.success) {
      setErrors(pathErrors(parsed.error.issues));
      return;
    }
    setErrors({});
    add.mutate();
  };

  const message = describeError(add.error).message;

  return (
    <Panel title="Días sin atención">
      <p className="mb-4 text-sm text-plum/70">
        Vacaciones, feriados o licencias: ese día no se ofrecen horas en la agenda pública.
      </p>
      <form
        noValidate
        onSubmit={submit}
        className="grid items-end gap-3 sm:grid-cols-[1fr_2fr_auto]"
      >
        <Field label="Fecha" error={errors.date}>
          {(p) => (
            <TextInput
              {...p}
              invalid={p["aria-invalid"]}
              type="date"
              min={today}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          )}
        </Field>
        <Field label="Motivo" optional error={errors.reason}>
          {(p) => (
            <TextInput
              {...p}
              maxLength={120}
              placeholder="Ej.: vacaciones"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          )}
        </Field>
        <Button type="submit" disabled={add.isPending}>
          <CalendarOff aria-hidden="true" className="h-4 w-4" />
          Agregar
        </Button>
      </form>
      <div className="mt-4 space-y-3">
        {message && <FormAlert>{message}</FormAlert>}
        {conflicts !== null &&
          (conflicts > 0 ? (
            <FormAlert>
              Ese día hay {conflicts} {conflicts === 1 ? "cita activa" : "citas activas"}: no se
              cancelan solas.{" "}
              <Link
                to={`/admin/citas?terapeuta=${therapist.id}`}
                className="font-semibold underline"
              >
                Revisar citas
              </Link>
            </FormAlert>
          ) : (
            <SuccessNotice>Día agregado. No había citas ese día.</SuccessNotice>
          ))}
      </div>
      {therapist.exceptions.length > 0 && (
        <ul className="mt-5 divide-y divide-lilac/30">
          {therapist.exceptions.map((ex) => (
            <li key={ex.id} className="flex items-center justify-between gap-3 py-2.5">
              <span>
                <span className="font-semibold capitalize">{formatIsoDay(ex.date)}</span>
                {ex.reason && <span className="text-plum/70"> · {ex.reason}</span>}
              </span>
              <Button
                variant="ghost"
                className="px-2 py-1 text-sm text-rose-800"
                disabled={remove.isPending}
                onClick={() => remove.mutate(ex.id)}
                aria-label={`Quitar ${formatIsoDay(ex.date)}`}
              >
                <Trash2 aria-hidden="true" className="h-4 w-4" />
                Quitar
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
