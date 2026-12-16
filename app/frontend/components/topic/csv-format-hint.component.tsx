import React from "react";

interface CsvColumn {
  name: string;
  required?: boolean;
  description: string;
}

interface CsvFormatHintProps {
  intro: string;
  columns: CsvColumn[];
  example: string;
  notes: string[];
}

function CsvFormatHint({ intro, columns, example, notes }: CsvFormatHintProps) {
  return (
    <details className="CsvFormat">
      <summary>Show format and example</summary>
      <div className="CsvFormatBody">
        <div>{intro}</div>
        <ol>
          {columns.map(({ name, required, description }) => (
            <li key={name}>
              <strong>{name}</strong> ({required ? "required" : "optional"}):{" "}
              {description}
            </li>
          ))}
        </ol>
        <ul>
          {notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
        <pre>{example}</pre>
      </div>
    </details>
  );
}

export function UsersCsvHint() {
  return (
    <CsvFormatHint
      intro="One user per line, no header row."
      columns={[
        {
          name: "Username",
          required: true,
          description: "Wikipedia username, without the User: prefix",
        },
      ]}
      example={["ExampleEditor", "Jane Doe", "WikiWriter42"].join("\n")}
      notes={["Don't add any other columns."]}
    />
  );
}

export function ArticlesCsvHint() {
  return (
    <CsvFormatHint
      intro="One article per line, no header row. Columns in order:"
      columns={[
        {
          name: "Title",
          required: true,
          description: "article title as it appears on the wiki",
        },
        {
          name: "Centrality",
          description: "whole number from 1 to 10",
        },
        {
          name: "Tags",
          description: "separated by semicolons",
        },
      ]}
      example={[
        "Climate change,10,Science;Policy",
        "Sea level rise,8",
        "Carbon tax,,Policy",
        "Greenhouse gas",
        '"Lytton, British Columbia",2,Places',
      ].join("\n")}
      notes={[
        "For tags without a centrality, leave it empty but keep both commas.",
        "Put titles that contain commas in double quotes.",
      ]}
    />
  );
}
