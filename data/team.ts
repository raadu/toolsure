export type TeamMember = {
  name: string;
  /** Path under /public, e.g. "/team/anna.jpg". Square images work best. */
  image: string;
  linkedin: string;
  email: string;
};

// TODO: replace the placeholder photos with real ones.
export const team: TeamMember[] = [
  {
    name: "Raiyad Raad",
    image: "/team/placeholder.svg",
    linkedin: "https://www.linkedin.com/in/raiyadraad",
    email: "raiyad.raad@gmail.com",
  },
  {
    name: "Anton Stark",
    image: "/team/placeholder.svg",
    linkedin: "https://www.linkedin.com/in/anton-stark-4b8632213",
    email: "ant.stark@hotmail.com",
  },
];
