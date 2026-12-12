export interface FaqEntry {
  question: string
  answer: string
}

export const FAQ: FaqEntry[] = [
  {
    question: 'Does Relatix use AI or a language model?',
    answer:
      'No. Every schema, diagram element, validation issue, and SQL statement is produced by deterministic rules. There is no model, no inference, and no generative imagery anywhere in the pipeline.',
  },
  {
    question: 'Does it require an internet connection?',
    answer:
      'No. Relatix runs offline. The application does not use telemetry, external API calls, remote assets, or a content delivery network.',
  },
  {
    question: 'Can I edit a diagram created by the wizard?',
    answer:
      'Yes. Both input methods produce the same canonical schema, and every diagram remains fully editable. Each manual edit updates the schema, which stays the single source of truth.',
  },
  {
    question: 'What can I export?',
    answer:
      'SVG, PNG, PDF, JSON, and SQL. SVG is the primary diagram export and remains editable in standard SVG tools. Visual exports use a black-and-white style, with PNG scale and PDF page size or orientation options.',
  },
  {
    question: 'Which SQL dialect is generated?',
    answer:
      'SQLite DDL. Output is deterministic and includes explicit primary keys, foreign keys, unique constraints, and not-null rules where the ER semantics can be represented. Semantics SQLite cannot enforce are surfaced as warnings.',
  },
  {
    question: 'What happens when validation fails?',
    answer:
      'Error-severity issues block project saves and SQL generation. Warnings are allowed. The diagram keeps rendering while issues exist, so you can locate and fix them.',
  },
  {
    question: 'Where are my projects stored?',
    answer:
      'In a local SQLite database under the application data folder on your machine. Relatix does not upload project data. A crash-recovery journal is non-authoritative and requires explicit review.',
  },
  {
    question: 'Is there a macOS or Linux build?',
    answer:
      'No. Relatix targets Windows 10 and Windows 11 on x64. Other platforms are not part of the current scope.',
  },
  {
    question: 'Why might Windows show a SmartScreen warning?',
    answer:
      'Builds that are not code-signed can trigger a Windows SmartScreen prompt. The application does not claim code signing for a build unless one is actually signed.',
  },
]
