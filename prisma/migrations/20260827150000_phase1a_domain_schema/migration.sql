-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Sex" AS ENUM ('MALE', 'FEMALE', 'OTHER', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "IdentifierType" AS ENUM ('FACILITY_MRN', 'NATIONAL_ID', 'OTHER');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "EncounterType" AS ENUM ('OUTPATIENT', 'INPATIENT', 'EMERGENCY', 'FOLLOW_UP', 'OTHER');

-- CreateEnum
CREATE TYPE "EncounterStatus" AS ENUM ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "DiagnosisType" AS ENUM ('PROVISIONAL', 'CONFIRMED', 'DIFFERENTIAL', 'HISTORY');

-- CreateEnum
CREATE TYPE "MedicationStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'STOPPED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "AllergySeverity" AS ENUM ('MILD', 'MODERATE', 'SEVERE', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "AllergyStatus" AS ENUM ('ACTIVE', 'RESOLVED', 'ENTERED_IN_ERROR');

-- CreateEnum
CREATE TYPE "LabAbnormalFlag" AS ENUM ('NORMAL', 'LOW', 'HIGH', 'CRITICAL', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "RiskAssessmentStatus" AS ENUM ('PENDING', 'COMPLETED', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "RiskDisease" AS ENUM ('DIABETES', 'HYPERTENSION', 'CARDIOVASCULAR_DISEASE');

-- CreateEnum
CREATE TYPE "RiskAlgorithm" AS ENUM ('DECISION_TREE', 'LOGISTIC_REGRESSION');

-- CreateEnum
CREATE TYPE "RiskClassification" AS ENUM ('LOW', 'MODERATE', 'HIGH', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "SurveillanceDisease" AS ENUM ('CHOLERA', 'TYPHOID');

-- CreateEnum
CREATE TYPE "CaseClassification" AS ENUM ('SUSPECTED', 'PROBABLE', 'CONFIRMED', 'DISCARDED');

-- CreateEnum
CREATE TYPE "SurveillanceCaseStatus" AS ENUM ('OPEN', 'CLOSED', 'UNDER_INVESTIGATION');

-- CreateEnum
CREATE TYPE "GeoLevel" AS ENUM ('FACILITY', 'DISTRICT', 'PROVINCE');

-- CreateEnum
CREATE TYPE "AlertLevel" AS ENUM ('LOW', 'MODERATE', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "AlertStatus" AS ENUM ('ACTIVE', 'ACKNOWLEDGED', 'RESOLVED', 'DISMISSED');

-- CreateEnum
CREATE TYPE "AuditOutcome" AS ENUM ('SUCCESS', 'FAILURE', 'DENIED');

-- CreateTable
CREATE TABLE "provinces" (
    "id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "provinces_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "districts" (
    "id" UUID NOT NULL,
    "province_id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "districts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "facilities" (
    "id" UUID NOT NULL,
    "district_id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "external_code" VARCHAR(64),
    "name" VARCHAR(160) NOT NULL,
    "facility_type" VARCHAR(64),
    "address_line" VARCHAR(255),
    "phone" VARCHAR(40),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "facilities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "first_name" VARCHAR(100) NOT NULL,
    "last_name" VARCHAR(100) NOT NULL,
    "phone" VARCHAR(40),
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" UUID NOT NULL,
    "code" VARCHAR(64) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" TEXT,
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permissions" (
    "id" UUID NOT NULL,
    "code" VARCHAR(96) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_roles" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role_id" UUID NOT NULL,
    "assigned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "assigned_by_id" UUID,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "id" UUID NOT NULL,
    "role_id" UUID NOT NULL,
    "permission_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_facilities" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "facility_id" UUID NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_facilities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "patients" (
    "id" UUID NOT NULL,
    "registered_facility_id" UUID NOT NULL,
    "first_name" VARCHAR(100) NOT NULL,
    "middle_name" VARCHAR(100),
    "surname" VARCHAR(100) NOT NULL,
    "date_of_birth" DATE NOT NULL,
    "sex" "Sex" NOT NULL,
    "phone" VARCHAR(40),
    "email" VARCHAR(255),
    "address_line" VARCHAR(255),
    "city_or_village" VARCHAR(120),
    "emergency_contact_name" VARCHAR(160),
    "emergency_contact_phone" VARCHAR(40),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "deleted_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "created_by_id" UUID,

    CONSTRAINT "patients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "patient_identifiers" (
    "id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "identifier_type" "IdentifierType" NOT NULL,
    "identifier_value" VARCHAR(64) NOT NULL,
    "facility_id" UUID,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "issued_at" DATE,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "patient_identifiers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "encounters" (
    "id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "facility_id" UUID NOT NULL,
    "attending_user_id" UUID,
    "encounter_type" "EncounterType" NOT NULL,
    "encounter_at" TIMESTAMPTZ(6) NOT NULL,
    "chief_complaint" TEXT,
    "clinical_notes" TEXT,
    "status" "EncounterStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "deleted_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "created_by_id" UUID,

    CONSTRAINT "encounters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vital_signs" (
    "id" UUID NOT NULL,
    "encounter_id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "recorded_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "systolic_bp" INTEGER,
    "diastolic_bp" INTEGER,
    "heart_rate" INTEGER,
    "respiratory_rate" INTEGER,
    "temperature_c" DECIMAL(4,1),
    "oxygen_saturation" DECIMAL(5,2),
    "weight_kg" DECIMAL(6,2),
    "height_cm" DECIMAL(5,2),
    "bmi" DECIMAL(5,2),
    "recorded_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vital_signs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diagnoses" (
    "id" UUID NOT NULL,
    "encounter_id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "diagnosis_name" VARCHAR(255) NOT NULL,
    "diagnosis_code" VARCHAR(32),
    "diagnosis_type" "DiagnosisType" NOT NULL DEFAULT 'PROVISIONAL',
    "diagnosed_at" DATE NOT NULL,
    "notes" TEXT,
    "recorded_by_id" UUID,
    "deleted_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "diagnoses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "medications" (
    "id" UUID NOT NULL,
    "encounter_id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "medication_name" VARCHAR(255) NOT NULL,
    "dosage" VARCHAR(100),
    "frequency" VARCHAR(100),
    "route" VARCHAR(64),
    "duration_text" VARCHAR(100),
    "start_date" DATE,
    "end_date" DATE,
    "status" "MedicationStatus" NOT NULL DEFAULT 'ACTIVE',
    "notes" TEXT,
    "prescribed_by_id" UUID,
    "deleted_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "medications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "patient_allergies" (
    "id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "allergen" VARCHAR(255) NOT NULL,
    "reaction" VARCHAR(255),
    "severity" "AllergySeverity" NOT NULL DEFAULT 'UNKNOWN',
    "status" "AllergyStatus" NOT NULL DEFAULT 'ACTIVE',
    "recorded_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "recorded_by_id" UUID,
    "notes" TEXT,
    "deleted_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "patient_allergies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "laboratory_results" (
    "id" UUID NOT NULL,
    "encounter_id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "facility_id" UUID,
    "test_name" VARCHAR(255) NOT NULL,
    "test_code" VARCHAR(64),
    "numeric_value" DECIMAL(18,6),
    "textual_value" VARCHAR(512),
    "unit" VARCHAR(64),
    "reference_range" VARCHAR(128),
    "abnormal_flag" "LabAbnormalFlag" NOT NULL DEFAULT 'UNKNOWN',
    "resulted_at" TIMESTAMPTZ(6) NOT NULL,
    "notes" TEXT,
    "recorded_by_id" UUID,
    "deleted_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "laboratory_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "risk_assessments" (
    "id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "requested_by_id" UUID NOT NULL,
    "encounter_id" UUID,
    "assessed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "RiskAssessmentStatus" NOT NULL DEFAULT 'PENDING',
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "risk_assessments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "risk_assessment_diseases" (
    "id" UUID NOT NULL,
    "risk_assessment_id" UUID NOT NULL,
    "disease" "RiskDisease" NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "risk_assessment_diseases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "risk_predictions" (
    "id" UUID NOT NULL,
    "risk_assessment_id" UUID NOT NULL,
    "patient_id" UUID NOT NULL,
    "disease" "RiskDisease" NOT NULL,
    "algorithm" "RiskAlgorithm" NOT NULL,
    "model_name" VARCHAR(120) NOT NULL,
    "model_version" VARCHAR(64) NOT NULL,
    "risk_classification" "RiskClassification" NOT NULL,
    "probability_score" DECIMAL(8,6),
    "predicted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "feature_snapshot" JSONB NOT NULL,
    "feature_schema_version" VARCHAR(32) NOT NULL,
    "disclaimer_code" VARCHAR(64) NOT NULL DEFAULT 'DECISION_SUPPORT_NOT_DIAGNOSIS',
    "ml_request_id" VARCHAR(64),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "risk_predictions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "surveillance_cases" (
    "id" UUID NOT NULL,
    "disease" "SurveillanceDisease" NOT NULL,
    "case_classification" "CaseClassification" NOT NULL DEFAULT 'SUSPECTED',
    "status" "SurveillanceCaseStatus" NOT NULL DEFAULT 'OPEN',
    "patient_id" UUID,
    "facility_id" UUID NOT NULL,
    "district_id" UUID NOT NULL,
    "province_id" UUID NOT NULL,
    "report_date" DATE NOT NULL,
    "onset_date" DATE,
    "notes" TEXT,
    "reported_by_id" UUID,
    "deleted_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "surveillance_cases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "surveillance_alerts" (
    "id" UUID NOT NULL,
    "disease" "SurveillanceDisease" NOT NULL,
    "geo_level" "GeoLevel" NOT NULL,
    "facility_id" UUID,
    "district_id" UUID,
    "province_id" UUID,
    "alert_level" "AlertLevel" NOT NULL,
    "trigger_reason" VARCHAR(255) NOT NULL,
    "observed_case_count" INTEGER NOT NULL,
    "threshold_value" INTEGER NOT NULL,
    "detected_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "AlertStatus" NOT NULL DEFAULT 'ACTIVE',
    "acknowledged_by_id" UUID,
    "acknowledged_at" TIMESTAMPTZ(6),
    "resolved_at" TIMESTAMPTZ(6),
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "surveillance_alerts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "actor_user_id" UUID,
    "action" VARCHAR(96) NOT NULL,
    "entity_type" VARCHAR(64) NOT NULL,
    "entity_id" UUID,
    "outcome" "AuditOutcome" NOT NULL,
    "ip_address" VARCHAR(64),
    "user_agent" VARCHAR(512),
    "metadata" JSONB,
    "occurred_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "provinces_code_key" ON "provinces"("code");

-- CreateIndex
CREATE INDEX "provinces_name_idx" ON "provinces"("name");

-- CreateIndex
CREATE INDEX "provinces_is_active_idx" ON "provinces"("is_active");

-- CreateIndex
CREATE INDEX "districts_province_id_idx" ON "districts"("province_id");

-- CreateIndex
CREATE INDEX "districts_name_idx" ON "districts"("name");

-- CreateIndex
CREATE INDEX "districts_is_active_idx" ON "districts"("is_active");

-- CreateIndex
CREATE UNIQUE INDEX "districts_province_id_code_key" ON "districts"("province_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "facilities_code_key" ON "facilities"("code");

-- CreateIndex
CREATE INDEX "facilities_district_id_idx" ON "facilities"("district_id");

-- CreateIndex
CREATE INDEX "facilities_external_code_idx" ON "facilities"("external_code");

-- CreateIndex
CREATE INDEX "facilities_name_idx" ON "facilities"("name");

-- CreateIndex
CREATE INDEX "facilities_is_active_idx" ON "facilities"("is_active");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_status_idx" ON "users"("status");

-- CreateIndex
CREATE INDEX "users_deleted_at_idx" ON "users"("deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "roles_code_key" ON "roles"("code");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_code_key" ON "permissions"("code");

-- CreateIndex
CREATE INDEX "user_roles_user_id_idx" ON "user_roles"("user_id");

-- CreateIndex
CREATE INDEX "user_roles_role_id_idx" ON "user_roles"("role_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_roles_user_id_role_id_key" ON "user_roles"("user_id", "role_id");

-- CreateIndex
CREATE INDEX "role_permissions_role_id_idx" ON "role_permissions"("role_id");

-- CreateIndex
CREATE INDEX "role_permissions_permission_id_idx" ON "role_permissions"("permission_id");

-- CreateIndex
CREATE UNIQUE INDEX "role_permissions_role_id_permission_id_key" ON "role_permissions"("role_id", "permission_id");

-- CreateIndex
CREATE INDEX "user_facilities_facility_id_idx" ON "user_facilities"("facility_id");

-- CreateIndex
CREATE INDEX "user_facilities_user_id_idx" ON "user_facilities"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_facilities_user_id_facility_id_key" ON "user_facilities"("user_id", "facility_id");

-- CreateIndex
CREATE INDEX "patients_surname_idx" ON "patients"("surname");

-- CreateIndex
CREATE INDEX "patients_date_of_birth_idx" ON "patients"("date_of_birth");

-- CreateIndex
CREATE INDEX "patients_registered_facility_id_idx" ON "patients"("registered_facility_id");

-- CreateIndex
CREATE INDEX "patients_is_active_idx" ON "patients"("is_active");

-- CreateIndex
CREATE INDEX "patients_deleted_at_idx" ON "patients"("deleted_at");

-- CreateIndex
CREATE INDEX "patients_registered_facility_id_surname_idx" ON "patients"("registered_facility_id", "surname");

-- CreateIndex
CREATE INDEX "patient_identifiers_patient_id_idx" ON "patient_identifiers"("patient_id");

-- CreateIndex
CREATE INDEX "patient_identifiers_facility_id_idx" ON "patient_identifiers"("facility_id");

-- CreateIndex
CREATE INDEX "patient_identifiers_identifier_type_identifier_value_idx" ON "patient_identifiers"("identifier_type", "identifier_value");

-- CreateIndex
CREATE INDEX "encounters_patient_id_idx" ON "encounters"("patient_id");

-- CreateIndex
CREATE INDEX "encounters_facility_id_idx" ON "encounters"("facility_id");

-- CreateIndex
CREATE INDEX "encounters_encounter_at_idx" ON "encounters"("encounter_at");

-- CreateIndex
CREATE INDEX "encounters_attending_user_id_idx" ON "encounters"("attending_user_id");

-- CreateIndex
CREATE INDEX "encounters_status_idx" ON "encounters"("status");

-- CreateIndex
CREATE INDEX "encounters_deleted_at_idx" ON "encounters"("deleted_at");

-- CreateIndex
CREATE INDEX "encounters_patient_id_encounter_at_idx" ON "encounters"("patient_id", "encounter_at" DESC);

-- CreateIndex
CREATE INDEX "vital_signs_encounter_id_idx" ON "vital_signs"("encounter_id");

-- CreateIndex
CREATE INDEX "vital_signs_patient_id_idx" ON "vital_signs"("patient_id");

-- CreateIndex
CREATE INDEX "vital_signs_recorded_at_idx" ON "vital_signs"("recorded_at");

-- CreateIndex
CREATE INDEX "diagnoses_encounter_id_idx" ON "diagnoses"("encounter_id");

-- CreateIndex
CREATE INDEX "diagnoses_patient_id_idx" ON "diagnoses"("patient_id");

-- CreateIndex
CREATE INDEX "diagnoses_diagnosed_at_idx" ON "diagnoses"("diagnosed_at");

-- CreateIndex
CREATE INDEX "diagnoses_diagnosis_code_idx" ON "diagnoses"("diagnosis_code");

-- CreateIndex
CREATE INDEX "diagnoses_patient_id_diagnosed_at_idx" ON "diagnoses"("patient_id", "diagnosed_at");

-- CreateIndex
CREATE INDEX "medications_encounter_id_idx" ON "medications"("encounter_id");

-- CreateIndex
CREATE INDEX "medications_patient_id_idx" ON "medications"("patient_id");

-- CreateIndex
CREATE INDEX "medications_status_idx" ON "medications"("status");

-- CreateIndex
CREATE INDEX "patient_allergies_patient_id_idx" ON "patient_allergies"("patient_id");

-- CreateIndex
CREATE INDEX "patient_allergies_status_idx" ON "patient_allergies"("status");

-- CreateIndex
CREATE INDEX "laboratory_results_encounter_id_idx" ON "laboratory_results"("encounter_id");

-- CreateIndex
CREATE INDEX "laboratory_results_patient_id_idx" ON "laboratory_results"("patient_id");

-- CreateIndex
CREATE INDEX "laboratory_results_resulted_at_idx" ON "laboratory_results"("resulted_at");

-- CreateIndex
CREATE INDEX "laboratory_results_test_code_idx" ON "laboratory_results"("test_code");

-- CreateIndex
CREATE INDEX "laboratory_results_patient_id_resulted_at_idx" ON "laboratory_results"("patient_id", "resulted_at");

-- CreateIndex
CREATE INDEX "risk_assessments_patient_id_idx" ON "risk_assessments"("patient_id");

-- CreateIndex
CREATE INDEX "risk_assessments_requested_by_id_idx" ON "risk_assessments"("requested_by_id");

-- CreateIndex
CREATE INDEX "risk_assessments_encounter_id_idx" ON "risk_assessments"("encounter_id");

-- CreateIndex
CREATE INDEX "risk_assessments_assessed_at_idx" ON "risk_assessments"("assessed_at");

-- CreateIndex
CREATE INDEX "risk_assessments_status_idx" ON "risk_assessments"("status");

-- CreateIndex
CREATE INDEX "risk_assessment_diseases_risk_assessment_id_idx" ON "risk_assessment_diseases"("risk_assessment_id");

-- CreateIndex
CREATE UNIQUE INDEX "risk_assessment_diseases_risk_assessment_id_disease_key" ON "risk_assessment_diseases"("risk_assessment_id", "disease");

-- CreateIndex
CREATE INDEX "risk_predictions_risk_assessment_id_idx" ON "risk_predictions"("risk_assessment_id");

-- CreateIndex
CREATE INDEX "risk_predictions_patient_id_idx" ON "risk_predictions"("patient_id");

-- CreateIndex
CREATE INDEX "risk_predictions_disease_idx" ON "risk_predictions"("disease");

-- CreateIndex
CREATE INDEX "risk_predictions_algorithm_idx" ON "risk_predictions"("algorithm");

-- CreateIndex
CREATE INDEX "risk_predictions_predicted_at_idx" ON "risk_predictions"("predicted_at");

-- CreateIndex
CREATE INDEX "risk_predictions_patient_id_disease_predicted_at_idx" ON "risk_predictions"("patient_id", "disease", "predicted_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "risk_predictions_risk_assessment_id_disease_algorithm_key" ON "risk_predictions"("risk_assessment_id", "disease", "algorithm");

-- CreateIndex
CREATE INDEX "surveillance_cases_disease_idx" ON "surveillance_cases"("disease");

-- CreateIndex
CREATE INDEX "surveillance_cases_report_date_idx" ON "surveillance_cases"("report_date");

-- CreateIndex
CREATE INDEX "surveillance_cases_facility_id_idx" ON "surveillance_cases"("facility_id");

-- CreateIndex
CREATE INDEX "surveillance_cases_district_id_idx" ON "surveillance_cases"("district_id");

-- CreateIndex
CREATE INDEX "surveillance_cases_province_id_idx" ON "surveillance_cases"("province_id");

-- CreateIndex
CREATE INDEX "surveillance_cases_case_classification_idx" ON "surveillance_cases"("case_classification");

-- CreateIndex
CREATE INDEX "surveillance_cases_status_idx" ON "surveillance_cases"("status");

-- CreateIndex
CREATE INDEX "surveillance_cases_disease_report_date_idx" ON "surveillance_cases"("disease", "report_date");

-- CreateIndex
CREATE INDEX "surveillance_cases_disease_province_id_report_date_idx" ON "surveillance_cases"("disease", "province_id", "report_date");

-- CreateIndex
CREATE INDEX "surveillance_alerts_disease_idx" ON "surveillance_alerts"("disease");

-- CreateIndex
CREATE INDEX "surveillance_alerts_geo_level_idx" ON "surveillance_alerts"("geo_level");

-- CreateIndex
CREATE INDEX "surveillance_alerts_alert_level_idx" ON "surveillance_alerts"("alert_level");

-- CreateIndex
CREATE INDEX "surveillance_alerts_detected_at_idx" ON "surveillance_alerts"("detected_at");

-- CreateIndex
CREATE INDEX "surveillance_alerts_status_idx" ON "surveillance_alerts"("status");

-- CreateIndex
CREATE INDEX "surveillance_alerts_facility_id_idx" ON "surveillance_alerts"("facility_id");

-- CreateIndex
CREATE INDEX "surveillance_alerts_district_id_idx" ON "surveillance_alerts"("district_id");

-- CreateIndex
CREATE INDEX "surveillance_alerts_province_id_idx" ON "surveillance_alerts"("province_id");

-- CreateIndex
CREATE INDEX "audit_logs_actor_user_id_idx" ON "audit_logs"("actor_user_id");

-- CreateIndex
CREATE INDEX "audit_logs_action_idx" ON "audit_logs"("action");

-- CreateIndex
CREATE INDEX "audit_logs_entity_type_idx" ON "audit_logs"("entity_type");

-- CreateIndex
CREATE INDEX "audit_logs_entity_id_idx" ON "audit_logs"("entity_id");

-- CreateIndex
CREATE INDEX "audit_logs_occurred_at_idx" ON "audit_logs"("occurred_at");

-- CreateIndex
CREATE INDEX "audit_logs_entity_type_entity_id_occurred_at_idx" ON "audit_logs"("entity_type", "entity_id", "occurred_at" DESC);

-- AddForeignKey
ALTER TABLE "districts" ADD CONSTRAINT "districts_province_id_fkey" FOREIGN KEY ("province_id") REFERENCES "provinces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "facilities" ADD CONSTRAINT "facilities_district_id_fkey" FOREIGN KEY ("district_id") REFERENCES "districts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_assigned_by_id_fkey" FOREIGN KEY ("assigned_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_facilities" ADD CONSTRAINT "user_facilities_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_facilities" ADD CONSTRAINT "user_facilities_facility_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "facilities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patients" ADD CONSTRAINT "patients_registered_facility_id_fkey" FOREIGN KEY ("registered_facility_id") REFERENCES "facilities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patients" ADD CONSTRAINT "patients_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_identifiers" ADD CONSTRAINT "patient_identifiers_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_identifiers" ADD CONSTRAINT "patient_identifiers_facility_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "facilities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "encounters" ADD CONSTRAINT "encounters_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "encounters" ADD CONSTRAINT "encounters_facility_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "facilities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "encounters" ADD CONSTRAINT "encounters_attending_user_id_fkey" FOREIGN KEY ("attending_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "encounters" ADD CONSTRAINT "encounters_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vital_signs" ADD CONSTRAINT "vital_signs_encounter_id_fkey" FOREIGN KEY ("encounter_id") REFERENCES "encounters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vital_signs" ADD CONSTRAINT "vital_signs_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vital_signs" ADD CONSTRAINT "vital_signs_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diagnoses" ADD CONSTRAINT "diagnoses_encounter_id_fkey" FOREIGN KEY ("encounter_id") REFERENCES "encounters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diagnoses" ADD CONSTRAINT "diagnoses_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diagnoses" ADD CONSTRAINT "diagnoses_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medications" ADD CONSTRAINT "medications_encounter_id_fkey" FOREIGN KEY ("encounter_id") REFERENCES "encounters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medications" ADD CONSTRAINT "medications_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medications" ADD CONSTRAINT "medications_prescribed_by_id_fkey" FOREIGN KEY ("prescribed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_allergies" ADD CONSTRAINT "patient_allergies_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_allergies" ADD CONSTRAINT "patient_allergies_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "laboratory_results" ADD CONSTRAINT "laboratory_results_encounter_id_fkey" FOREIGN KEY ("encounter_id") REFERENCES "encounters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "laboratory_results" ADD CONSTRAINT "laboratory_results_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "laboratory_results" ADD CONSTRAINT "laboratory_results_facility_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "facilities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "laboratory_results" ADD CONSTRAINT "laboratory_results_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risk_assessments" ADD CONSTRAINT "risk_assessments_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risk_assessments" ADD CONSTRAINT "risk_assessments_requested_by_id_fkey" FOREIGN KEY ("requested_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risk_assessments" ADD CONSTRAINT "risk_assessments_encounter_id_fkey" FOREIGN KEY ("encounter_id") REFERENCES "encounters"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risk_assessment_diseases" ADD CONSTRAINT "risk_assessment_diseases_risk_assessment_id_fkey" FOREIGN KEY ("risk_assessment_id") REFERENCES "risk_assessments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risk_predictions" ADD CONSTRAINT "risk_predictions_risk_assessment_id_fkey" FOREIGN KEY ("risk_assessment_id") REFERENCES "risk_assessments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "risk_predictions" ADD CONSTRAINT "risk_predictions_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "surveillance_cases" ADD CONSTRAINT "surveillance_cases_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "surveillance_cases" ADD CONSTRAINT "surveillance_cases_facility_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "facilities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "surveillance_cases" ADD CONSTRAINT "surveillance_cases_district_id_fkey" FOREIGN KEY ("district_id") REFERENCES "districts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "surveillance_cases" ADD CONSTRAINT "surveillance_cases_province_id_fkey" FOREIGN KEY ("province_id") REFERENCES "provinces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "surveillance_cases" ADD CONSTRAINT "surveillance_cases_reported_by_id_fkey" FOREIGN KEY ("reported_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "surveillance_alerts" ADD CONSTRAINT "surveillance_alerts_facility_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "facilities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "surveillance_alerts" ADD CONSTRAINT "surveillance_alerts_district_id_fkey" FOREIGN KEY ("district_id") REFERENCES "districts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "surveillance_alerts" ADD CONSTRAINT "surveillance_alerts_province_id_fkey" FOREIGN KEY ("province_id") REFERENCES "provinces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "surveillance_alerts" ADD CONSTRAINT "surveillance_alerts_acknowledged_by_id_fkey" FOREIGN KEY ("acknowledged_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- ============================================================
-- Phase 1A supplemental constraints (partial uniques / CHECKs)
-- Prisma cannot express these cleanly in schema.prisma alone.
-- ============================================================

-- One primary facility per user
CREATE UNIQUE INDEX "user_facilities_one_primary_per_user"
ON "user_facilities" ("user_id")
WHERE "is_primary" = true;

-- Facility MRN unique within facility
CREATE UNIQUE INDEX "patient_identifiers_facility_mrn_unique"
ON "patient_identifiers" ("facility_id", "identifier_value")
WHERE "identifier_type" = 'FACILITY_MRN';

-- National ID unique system-wide
CREATE UNIQUE INDEX "patient_identifiers_national_id_unique"
ON "patient_identifiers" ("identifier_value")
WHERE "identifier_type" = 'NATIONAL_ID';

-- OTHER identifiers unique per patient
CREATE UNIQUE INDEX "patient_identifiers_other_per_patient_unique"
ON "patient_identifiers" ("patient_id", "identifier_type", "identifier_value")
WHERE "identifier_type" = 'OTHER';

-- FACILITY_MRN requires facility_id
ALTER TABLE "patient_identifiers"
ADD CONSTRAINT "patient_identifiers_facility_mrn_requires_facility"
CHECK (
  ("identifier_type" <> 'FACILITY_MRN'::"IdentifierType")
  OR ("facility_id" IS NOT NULL)
);

-- Laboratory result must have numeric or textual value
ALTER TABLE "laboratory_results"
ADD CONSTRAINT "laboratory_results_value_present"
CHECK (
  ("numeric_value" IS NOT NULL) OR ("textual_value" IS NOT NULL)
);

-- Active allergy uniqueness per patient/allergen
CREATE UNIQUE INDEX "patient_allergies_active_allergen_unique"
ON "patient_allergies" ("patient_id", "allergen")
WHERE "status" = 'ACTIVE' AND "deleted_at" IS NULL;

-- Vital sign sanity checks (nullable measurements)
ALTER TABLE "vital_signs"
ADD CONSTRAINT "vital_signs_bp_positive"
CHECK (
  ("systolic_bp" IS NULL OR "systolic_bp" > 0)
  AND ("diastolic_bp" IS NULL OR "diastolic_bp" > 0)
);

ALTER TABLE "vital_signs"
ADD CONSTRAINT "vital_signs_anthropometrics_positive"
CHECK (
  ("weight_kg" IS NULL OR "weight_kg" > 0)
  AND ("height_cm" IS NULL OR "height_cm" > 0)
  AND ("bmi" IS NULL OR "bmi" > 0)
);

-- BMI only when both height and weight present (service still computes value)
ALTER TABLE "vital_signs"
ADD CONSTRAINT "vital_signs_bmi_requires_height_weight"
CHECK (
  ("bmi" IS NULL)
  OR ("height_cm" IS NOT NULL AND "weight_kg" IS NOT NULL)
);

-- Risk probability bounds
ALTER TABLE "risk_predictions"
ADD CONSTRAINT "risk_predictions_probability_bounds"
CHECK (
  ("probability_score" IS NULL)
  OR ("probability_score" >= 0 AND "probability_score" <= 1)
);

-- Surveillance alert non-negative counts
ALTER TABLE "surveillance_alerts"
ADD CONSTRAINT "surveillance_alerts_counts_non_negative"
CHECK (
  "observed_case_count" >= 0 AND "threshold_value" >= 0
);
