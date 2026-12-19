// Tipos de la API generados desde docs/api/openapi.yaml (npm run api:types).
// Importa los tipos desde aquí, no desde schema.d.ts, para tener nombres cortos.
import type { components } from "./schema";

type Schemas = components["schemas"];

export type Role = Schemas["Role"];
export type Me = Schemas["Me"];
export type StaffInfo = Schemas["StaffInfo"];
export type TenantCapabilities = Schemas["TenantCapabilities"];
export type StaffGym = Schemas["StaffGym"];
export type ApiError = Schemas["Error"];
export type GymSetup = Schemas["GymSetup"];
export type SetupStep = Schemas["SetupStep"];
export type SetupStepKey = Schemas["SetupStepKey"];
export type GymCreate = Schemas["GymCreate"];
export type GymSchedule = Schemas["GymSchedule"];
export type BillingPolicy = Schemas["BillingPolicy"];
export type BillingPolicyInput = Schemas["BillingPolicyInput"];
export type BillingPolicyKind = Schemas["BillingPolicyKind"];
export type RecurringRules = Schemas["RecurringRules"];
export type MinimumTerm = Schemas["MinimumTerm"];
export type OneTimeRules = Schemas["OneTimeRules"];

export type Plan = Schemas["Plan"];
export type PlanInput = Schemas["PlanInput"];
export type GuestPass = Schemas["GuestPass"];
export type GuestPasses = Schemas["GuestPasses"];
export type GuestReservation = Schemas["GuestReservation"];
export type GuestQr = Schemas["GuestQr"];
export type PlanBillingRules = Schemas["PlanBillingRules"];
export type PlanRecurringRules = Schemas["PlanRecurringRules"];
export type PlanStatus = Schemas["PlanStatus"];
export type PriceChange = Schemas["PriceChange"];
export type PriceChangeInput = Schemas["PriceChangeInput"];
export type BillingCalendar = Schemas["BillingCalendar"];
export type BillingCalendarInput = Schemas["BillingCalendarInput"];
export type ClassDuration = Schemas["ClassDuration"];
export type ClassSettings = Schemas["ClassSettings"];
export type ClassSettingsInput = Schemas["ClassSettingsInput"];
export type Brand = Schemas["Brand"];
export type BrandInput = Schemas["BrandInput"];
export type MemberGym = Schemas["MemberGym"];
export type Membership = Schemas["Membership"];
export type AccessQr = Schemas["AccessQr"];
export type MemberLegalDocument = Schemas["MemberLegalDocument"];
export type EnrollQuote = Schemas["EnrollQuote"];
export type PendingCharges = Schemas["PendingCharges"];
export type PaymentMethod = Schemas["PaymentMethod"];
export type MemberSessions = Schemas["MemberSessions"];
export type MemberSession = Schemas["MemberSession"];
export type LegalDocument = Schemas["LegalDocument"];
export type LegalDocumentKind = Schemas["LegalDocumentKind"];
export type LegalVersion = Schemas["LegalVersion"];
export type LegalDraft = Schemas["LegalDraft"];
export type LegalDraftInput = Schemas["LegalDraftInput"];
export type LegalSection = Schemas["LegalSection"];
export type PriceChangeRef = Schemas["PriceChangeRef"];
export type Reacceptance = Schemas["Reacceptance"];
export type LegalFile = Schemas["LegalFile"];
export type LegalFormat = Schemas["LegalFormat"];

export type Team = Schemas["Team"];
export type TeamRole = Schemas["TeamRole"];
export type TeamMember = Schemas["TeamMember"];
export type TeamInvite = Schemas["TeamInvite"];
export type TeamAccess = Schemas["TeamAccess"];
export type TeamAction = Schemas["TeamAction"];
export type TeamInvitationPreview = Schemas["TeamInvitationPreview"];

export type MemberPaymentStatus = Schemas["MemberPaymentStatus"];

// Bitácora de accesos y entrada manual (D-63, RN-49); historial de cargos del socio (APP-302).
export type CredentialType = Schemas["CredentialType"];
export type CheckIn = Schemas["CheckIn"];
export type CheckInLog = Schemas["CheckInLog"];
export type ManualEntryInput = Schemas["ManualEntryInput"];
export type ManualEntry = Schemas["ManualEntry"];
export type MemberCharge = Schemas["MemberCharge"];
export type MemberCharges = Schemas["MemberCharges"];
export type MemberPersonalDataInput = Schemas["MemberPersonalDataInput"];
// Datos generales y horario de la sucursal (BE-104).
export type GymDetails = Schemas["GymDetails"];
export type GymUpdate = Schemas["GymUpdate"];
// Baja anticipada, revocación y reglas del contrato (anexo).
export type CancellationStatus = Schemas["CancellationStatus"];
export type ContractRules = Schemas["ContractRules"];
// Alta de socios en mostrador.
export type DeskEnrollment = Schemas["DeskEnrollment"];
export type DeskEnrollmentInput = Schemas["DeskEnrollmentInput"];
// Ícono de la app instalada por sucursal.
export type AppIcon = Schemas["AppIcon"];
export type PublicGymApp = Schemas["PublicGymApp"];
