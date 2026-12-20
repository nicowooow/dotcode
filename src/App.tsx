import "./App.css";
import rightOption from "./assets/data/right-options.json";
import leftOption from "./assets/data/left-options.json";
import { HorizontalNav } from "./components/layout/horizontal-nav";

function App() {
  return (
    <>
      <HorizontalNav rOptions={rightOption} lOptions={leftOption} />
      <main className="container min-h-full min-w-full">
        <p>sadhkkkkkkk</p>
        <p>jhkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkka</p>
      </main>
    </>
  );
}

export default App;
