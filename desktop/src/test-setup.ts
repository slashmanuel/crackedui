import { configure } from "@testing-library/react";

// pages load on first open, and in a full parallel run compiling one can take longer than the default 1 s wait
configure({ asyncUtilTimeout: 10000 });
