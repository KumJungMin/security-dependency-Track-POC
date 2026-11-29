package com.example.poc;

import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class AppTest {

  @Test
  public void serializesReleaseInfo() throws Exception {
    assertTrue(App.releaseInfoJson().contains("\"app\":\"poc-java-app\""));
  }
}
