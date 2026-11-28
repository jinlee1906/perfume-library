// Photo credits (/credits): the shelf photos are openly licensed photos from Wikimedia Commons, and
// their licences ask for the photographer and licence to be named.

import { Link } from "react-router";
import { ingredientsById } from "../data";
import shelfPhotos from "../data/shelf-photos.json";

interface Credit {
  title: string;
  page: string;
  author: string;
  license: string;
  licenseUrl: string | null;
}

export default function Credits() {
  const credits = Object.entries(shelfPhotos as Record<string, Credit>)
    .map(([id, c]) => ({ ingredient: ingredientsById.get(id), ...c }))
    .filter((c) => c.ingredient)
    .sort((a, b) => a.ingredient!.name.localeCompare(b.ingredient!.name));
  return (
    <>
      <title>Photo credits · Jin's Perfumery Library</title>
      <header className="page-intro">
        <div>
          <p className="eyebrow">Credits</p>
          <h1>
            Shelf <em>photos</em>
          </h1>
        </div>
        <ul className="notes notes-lede">
          <li>From Wikimedia Commons, under open licences</li>
          <li>Pictures of what each material smells like, not of the material</li>
        </ul>
      </header>
      <table className="ingredient-table credits-table">
        <thead>
          <tr>
            <th scope="col">Ingredient</th>
            <th scope="col">Photo</th>
            <th scope="col">By</th>
            <th scope="col">Licence</th>
          </tr>
        </thead>
        <tbody>
          {credits.map((c) => (
            <tr key={c.ingredient!.id}>
              <td data-label="Ingredient">
                <Link to={`/ingredient/${c.ingredient!.id}`}>{c.ingredient!.name}</Link>
              </td>
              <td data-label="Photo">
                <a href={c.page} target="_blank" rel="noreferrer">
                  {c.title}
                </a>
              </td>
              <td data-label="By">{c.author}</td>
              <td data-label="Licence">
                {c.licenseUrl ? (
                  <a href={c.licenseUrl} target="_blank" rel="noreferrer">
                    {c.license}
                  </a>
                ) : (
                  c.license
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
