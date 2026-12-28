import _ from "lodash";
import React from "react";
import { Link, Outlet, ScrollRestoration } from "react-router-dom";
import { MdOutlineArrowDropDown } from "react-icons/md";
import { FiExternalLink } from "react-icons/fi";

import UserStatus from "./user-status.component";
import FeedbackButton from "./feedback-button.component";

const SEARCH_TOOLS = [
  {
    path: "/search/wikidata-tool",
    label: "Wikidata Tool",
    short:
      "Find articles by their characteristics, such as people of a given occupation, gender, or nationality, using Wikidata.",
  },
  {
    path: "/search/wikipedia-category-tool",
    label: "Wikipedia Category Tool",
    short:
      "Collect articles by browsing a Wikipedia category and its subcategories.",
  },
  {
    path: "/search/wiki-dashboard-course-tool",
    label: "Education Dashboard Course Tool",
    short:
      "Import the articles edited in a Wiki Education / Programs & Events Dashboard course.",
  },
  {
    path: "/search/wiki-dashboard-user-tool",
    label: "Education Dashboard User Tool",
    short:
      "Import the articles a single editor worked on, from their Dashboard profile.",
  },
  {
    path: "/search/petscan-tool",
    label: "Petscan Tool",
    short:
      "Import a ready-made list of articles from PetScan using its query ID.",
  },
  {
    path: "/search/pagepile-tool",
    label: "Pagepile Tool",
    short: "Import a saved list of pages from PagePile using its ID.",
  },
  {
    path: "/search/user-set-tool",
    label: "User Set Tool",
    short:
      "Get the articles edited by a predefined group of Wiki Education participants.",
  },
];

const EXTERNAL_TOOLS = [
  {
    url: "https://topic-builder.wikiedu.org/",
    label: "Topic Builder",
    domain: "topic-builder.wikiedu.org",
    short: "Build a list of Wikipedia articles on a topic.",
  },
];

function Root() {
  return (
    <>
      <header className="Header">
        <div className="Header-container">
          <div className="Header-left">
            <Link to={"/"}>
              <img
                className="Header-logo"
                src="/images/logo.png"
                alt="WikiEdu"
              />
            </Link>

            <Link to={"/"}>
              <h1 className="u-h2 u-mr3 Header-title">Visualizing Impact</h1>
            </Link>

            <div className="Header-nav">
              <div className="dropdown">
                <div className="dropbtn u-color-blue">
                  Tools <MdOutlineArrowDropDown />
                </div>
                <div className="dropdown-content">
                  {SEARCH_TOOLS.map((tool) => (
                    <Link
                      key={tool.path}
                      to={tool.path}
                      className="Dropdown-tool"
                    >
                      <span className="Dropdown-toolName">{tool.label}</span>
                      <span className="Dropdown-toolDesc">{tool.short}</span>
                    </Link>
                  ))}
                  {EXTERNAL_TOOLS.map((tool) => (
                    <a
                      key={tool.url}
                      href={tool.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="Dropdown-tool"
                    >
                      <span className="Dropdown-toolName">
                        {tool.label} <FiExternalLink size={12} />
                      </span>
                      <span className="Dropdown-toolDesc">{tool.short}</span>
                      <span className="Dropdown-toolDomain">
                        Opens {tool.domain} in a new tab
                      </span>
                    </a>
                  ))}
                </div>
              </div>

              <Link className="Header-navLink" to="/credits">
                Credits
              </Link>
            </div>
          </div>

          <div className="Header-right">
            <UserStatus />
            <span className="Header-divider" aria-hidden="true" />
            <FeedbackButton />
          </div>
        </div>
      </header>
      <ScrollRestoration />
      <Outlet />
    </>
  );
}

export default Root;
