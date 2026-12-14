import { describe, expect, it } from "vitest";
import { blogListQuerySchema, contactInputSchema, therapistFiltersSchema } from "./api";

const validContact = {
  name: "  Ana Pérez ",
  email: "ANA@Ejemplo.cl",
  phone: "+56 9 1234 5678",
  message: "Quisiera saber si atienden adolescentes los sábados.",
  consent: true,
};

describe("contactInputSchema", () => {
  it("acepta y normaliza un mensaje válido", () => {
    const data = contactInputSchema.parse(validContact);
    expect(data.name).toBe("Ana Pérez");
    expect(data.email).toBe("ana@ejemplo.cl");
    expect(data.phone).toBe("+56912345678");
  });

  it("el teléfono es opcional (vacío o ausente)", () => {
    expect(contactInputSchema.parse({ ...validContact, phone: "" }).phone).toBeUndefined();
    const { phone: _phone, ...withoutPhone } = validContact;
    expect(contactInputSchema.parse(withoutPhone).phone).toBeUndefined();
  });

  it("exige aceptar el aviso de privacidad", () => {
    const result = contactInputSchema.safeParse({ ...validContact, consent: false });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toMatch(/privacidad/);
  });

  it("rechaza correo, teléfono y mensaje inválidos", () => {
    expect(contactInputSchema.safeParse({ ...validContact, email: "no-es-correo" }).success).toBe(
      false,
    );
    expect(contactInputSchema.safeParse({ ...validContact, phone: "abc" }).success).toBe(false);
    expect(contactInputSchema.safeParse({ ...validContact, phone: "123" }).success).toBe(false);
    expect(contactInputSchema.safeParse({ ...validContact, message: "hola" }).success).toBe(false);
  });
});

describe("filtros y paginación", () => {
  it("valida filtros de terapeutas", () => {
    expect(therapistFiltersSchema.parse({ ageGroup: "teen", modality: "online" })).toEqual({
      ageGroup: "teen",
      modality: "online",
    });
    expect(therapistFiltersSchema.safeParse({ ageGroup: "baby" }).success).toBe(false);
    expect(therapistFiltersSchema.safeParse({ topic: "DROP TABLE" }).success).toBe(false);
  });

  it("aplica valores por defecto y convierte strings a número en la paginación", () => {
    expect(blogListQuerySchema.parse({})).toEqual({ page: 1, pageSize: 9 });
    expect(blogListQuerySchema.parse({ page: "2", pageSize: "6" })).toEqual({
      page: 2,
      pageSize: 6,
    });
    expect(blogListQuerySchema.safeParse({ pageSize: "500" }).success).toBe(false);
  });
});
