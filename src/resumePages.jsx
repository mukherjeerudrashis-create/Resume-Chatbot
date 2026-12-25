import React from 'react';
import { ArrowUpRight, Expand, Mail, Phone, Link2 } from 'lucide-react';

export const photos = [
  { src: '/frontend/projects/snapshot-2.png', caption: 'Laptop Price Predictor · Streamlit app' },
  { src: '/frontend/projects/snapshot-3.png', caption: 'Lenovo IdeaPad Slim 3 · Retail listing' },
  { src: '/frontend/projects/snapshot-1.png', caption: 'Australian apparel sales · Q4 2020' },
  { src: '/frontend/projects/chat.png?v=light', caption: 'Resume-Chatbot · Personal résumé Q&A' },
  { src: '/frontend/projects/landing.png', caption: 'Resume-Chatbot · Landing page' },
  { src: '/frontend/projects/hack-a-sol.jpg', caption: 'Hack-A-Sol 5.0 · Cybersecurity track winners', width: 1280, height: 720 },
  { src: '/frontend/projects/e-summit.jpg', caption: 'E-Summit ’26 · E-Cell hackathon winners', width: 1280, height: 853 },
];
const awardImages = [5, 6];

const projects = [
  {
    name: 'Resume-Chatbot', repo: 'Resume-Chatbot',
    dates: 'Nov 2026 – Dec 2026', images: [4, 3],
    memo: <>Personal résumé<br/><mark>Q&amp;A</mark></>,
    description: <>
      <p>I built the <mark>FastAPI backend</mark> for a personal chatbot that answers recruiters’ questions about my résumé.</p>
      <p>I prompted <mark>GPT-OSS-120B</mark> to extract my skills, education, projects and certifications into JSON. I used <mark>Pydantic</mark> to generate the JSON Schema and validate the response.</p>
      <p>My <mark>system prompts</mark> tell the chatbot to rely on my résumé and acknowledge missing information.</p>
    </>,
    tools: 'Python, FastAPI, Pydantic, Groq API, GPT-OSS-120B',
  },
  {
    name: 'Laptop Price Predictor', repo: 'Laptop_Price_Predictor',
    dates: '28 Jun – 05 Jul 2026', images: [0, 1],
    memo: <>Price estimate<br/><mark>₹74,980</mark></>,
    description: <>
      <p>My <mark>Streamlit app</mark> estimates prices from <mark>13+ hardware specs</mark>. It loads a saved model and uses NumPy to convert log prices back to rupees.</p>
      <p>I processed <mark>1,303 records</mark>, encoded IPS and touchscreen support, and grouped 118 CPU models into three brands.</p>
      <p>I explored price drivers with 5+ charts. <mark>RAM</mark> had the strongest correlation with price <mark>(0.74)</mark>, compared with 0.47 for pixel density.</p>
    </>,
    tools: 'Python, Streamlit, Pandas, NumPy, Matplotlib, Seaborn',
  },
  {
    name: 'Sales Insights Engine', repo: 'Sales-insights-engine',
    dates: 'Feb – Mar 2026', images: [2],
    memo: <>Australian apparel<br/><mark>Q4, 2020</mark></>,
    description: <>
      <p>I analysed the shopping patterns of <mark>7,560 customers</mark> across Australia, comparing sales by state, customer group, date and time of day.</p>
      <p>I grouped related features and used <mark>descriptive statistics</mark> to compare sales. I built <mark>12 visualizations</mark>, including histograms, box plots and line charts, to find peaks in activity.</p>
      <p>The men’s segment generated the <mark>most revenue</mark> and the seniors’ segment the least, helping identify where to focus marketing.</p>
    </>,
    tools: 'Python, data preprocessing, descriptive statistics, data visualization',
  },
];

const firstProject = 4;
const awardsPage = firstProject + projects.length * 2;
export const contents = [
  ['Profile', 1],
  ['Education', 2],
  ['Skills', 3],
  ...projects.map(({ name }, i) => [name, firstProject + i * 2]),
  ['Hackathons', awardsPage],
  ['Certification & practice', awardsPage + 1],
];

function Repository({ project }) {
  return (
    <a className="repo" href={'https://github.com/mukherjeerudrashis-create/' + project.repo}
      target="_blank" rel="noopener noreferrer" aria-label={'Open ' + project.name + ' on GitHub'}>
      <svg viewBox="0 0 24 24" width="38" height="38" aria-hidden="true" fill="currentColor">
        <path d="M12 .6a11.7 11.7 0 0 0-3.7 22.8c.6.1.8-.25.8-.57v-2.2c-3.3.72-4-1.4-4-1.4-.53-1.37-1.3-1.73-1.3-1.73-1.07-.74.08-.72.08-.72 1.18.08 1.8 1.21 1.8 1.21 1.06 1.8 2.75 1.28 3.44.98.1-.77.42-1.29.76-1.58-2.64-.3-5.4-1.32-5.4-5.88 0-1.3.46-2.36 1.22-3.19-.12-.3-.53-1.51.12-3.15 0 0 1-.32 3.23 1.22a11.2 11.2 0 0 1 5.9 0c2.24-1.54 3.23-1.22 3.23-1.22.65 1.64.24 2.85.12 3.15.76.83 1.22 1.9 1.22 3.19 0 4.57-2.78 5.57-5.42 5.87.43.37.8 1.1.8 2.21v3.24c0 .32.22.68.82.57A11.7 11.7 0 0 0 12 .6Z"/>
      </svg>
      <span>View on<br/>GitHub <ArrowUpRight size={14}/></span>
    </a>
  );
}

function Photo({ images, index, zoom }) {
  const photo = photos[index];
  return (
    <button className={'photo photo-' + index} onClick={() => zoom({ images, index })} aria-label={'Enlarge ' + photo.caption}>
      <img src={photo.src} alt={photo.caption} width={photo.width} height={photo.height} draggable="false"/>
      <Expand className="expand" size={17}/>
    </button>
  );
}

function Gallery({ project, zoom }) {
  return <>
    <div className="folio">{project.name}</div>
    <div className={'collage ' + (project.images.length === 1 ? 'sales' : 'laptop')}>
      {project.images.map(i => (
        <Photo key={i} images={project.images} index={i} zoom={zoom}/>
      ))}
      <Repository project={project}/>
      <div className="memo"><span>{project.memo}</span></div>
    </div>
  </>;
}

function Entry({ title, children }) {
  return <section className="entry"><h3>{title}</h3><p>{children}</p></section>;
}

export function PageContent({ index, go, zoom }) {
  if (index >= firstProject && index < awardsPage) {
    const project = projects[Math.floor((index - firstProject) / 2)];
    if (index % 2 === 0) return <Gallery project={project} zoom={zoom}/>;
    return <>
      <div className="folio">{project.dates}</div>
      <h2>{project.name}</h2>
      {project.description}
      <Entry title="Toolkit"><mark>{project.tools}</mark></Entry>
    </>;
  }
  switch (index) {
    case 0: return <>
      <div className="folio">Rudrashis Mukherjee</div>
      <h2>Contents</h2>
      <ol className="contents">
        {contents.map(([title, page]) => <li key={page}>
          <button onClick={() => go(page)}><span>{page >= firstProject && page < awardsPage ? <mark>{title}</mark> : title}</span><i/>{String(page+1).padStart(2, '0')}</button>
        </li>)}
      </ol>
      <i className="tape" aria-hidden="true"/>
    </>;
    case 1: return <>
      <div className="folio">Profile</div>
      <h2>Rudrashis<br/><em>Mukherjee</em></h2>
      <p>I’m a <mark>Data Science &amp; AI student</mark> at <mark>IIIT Naya Raipur</mark>. I work with <mark>Python</mark> to clean data, build <mark>machine learning models</mark> and visualize complex datasets.</p>
      <p>I’m interested in <mark>algorithm optimization</mark> and collaborating on <mark>machine learning projects</mark>.</p>
      <address>
        <a href="mailto:mukherjeerudrashis99@gmail.com"><Mail/>mukherjeerudrashis99@gmail.com</a>
        <a href="tel:+919832536106"><Phone/>+91 98325 36106</a>
        <a href="https://www.linkedin.com/in/rudrashis-mukherjee-479a04381/" target="_blank" rel="noopener noreferrer"><Link2/>LinkedIn <ArrowUpRight/></a>
      </address>
    </>;
    case 2: return <>
      <div className="folio">Background</div>
      <h2>Education</h2>
      <div className="study-card">
        <h3><mark>IIIT Naya Raipur</mark></h3>
        <p><mark>B.Tech in Data Science &amp; AI</mark></p>
        <p><mark>Second year</mark> · Raipur, India</p>
        <p className="grade"><mark>9.38</mark> <small>/ 10</small></p>
        <span className="folio">Cumulative GPA</span>
      </div>
    </>;
    case 3: return <>
      <div className="folio">Technical background</div>
      <h2>Skills</h2>
      <Entry title="Programming &amp; data"><mark>Python and SQL</mark>, NumPy and Pandas</Entry>
      <Entry title="Visualization &amp; machine learning"><mark>Matplotlib, Seaborn and Scikit-learn</mark></Entry>
      <Entry title="Generative AI"><mark>Prompt engineering</mark>, LLM API integration and structured information extraction</Entry>
      <Entry title="Backend development"><mark>FastAPI and Pydantic</mark>, JSON Schema and data validation</Entry>
      <Entry title="Analysis">Data cleaning, <mark>exploratory data analysis</mark>, descriptive statistics and insight generation</Entry>
    </>;
    case awardsPage: return <>
      <div className="folio">Awards</div>
      <h2>Hackathons</h2>
      <div className="award-win">
        <Entry title="Hack-A-Sol 5.0">My four-person team took <mark>first place</mark> in the cybersecurity track at IIIT Naya Raipur. We automated <mark>DPDP compliance audits</mark> for software repositories.</Entry>
        <Photo images={awardImages} index={5} zoom={zoom}/>
      </div>
      <div className="award-win">
        <Entry title="E-Summit ’26">I <mark>led a 36-hour development sprint</mark> at IIIT Naya Raipur. We placed first among <mark>100+ teams</mark>.</Entry>
        <Photo images={awardImages} index={6} zoom={zoom}/>
      </div>
      <Entry title="Adobe University Hackathon 2026">We <mark>cleared the first round</mark> of coding and multiple-choice questions. Our team was among 26,760 shortlisted from over 300,000 applicants.</Entry>
    </>;
    case awardsPage + 1: return <>
      <div className="folio">Certification &amp; practice</div>
      <h2>Beyond the classroom</h2>
      <Entry title="Applied Data Science with Python">I earned my <mark>Simplilearn certification</mark> in <mark>September 2025</mark> by completing a practical, project-based assessment.</Entry>
      <Entry title="Competitive programming">I’ve solved <mark>500 problems</mark> in <mark>data structures and algorithms</mark> across Codeforces, LeetCode, AtCoder and other platforms.</Entry>
      <a className="contact" href="mailto:mukherjeerudrashis99@gmail.com">Get in touch <ArrowUpRight size={18}/></a>
      <i className="tape" aria-hidden="true"/>
    </>;
  }
}
