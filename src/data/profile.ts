export const asset = (path: string) => import.meta.env.BASE_URL + path

export const profile = {
  brand: 'Haruki',
  name: 'Dhruba Jyoti Hazarika',
  role: 'Independent Software Builder',
  location: 'Assam, India',
  portrait: asset('images/portrait.webp'),
  badgePortrait: asset('images/portrait-small.webp'),
  resume: asset('resume.pdf'),
  github: 'https://github.com/HarukiDhruv',
  handle: 'HarukiDhruv',
  linkedin: 'https://www.linkedin.com/in/dhrubajyoti-hazarika/',
  education: 'B.Tech, Computer Science and Engineering',
  university: 'Kaziranga University',
  studyPeriod: '2023–2027 expected',
}
